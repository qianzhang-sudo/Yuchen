using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public static class HexFlipAnimator
{
    // 标准平面，便于从半径+边索引推导顶点（规则六边形）
    public enum Plane { XY, XZ, YZ }

    // 为每个目标保存当前运行中的协程，便于中断
    private static readonly Dictionary<Transform, Coroutine> Running = new Dictionary<Transform, Coroutine>();

    // 需要一个全局的驱动器来启动协程（隐藏在场景中）
    private class Driver : MonoBehaviour { }
    private static Driver _driver;
    private static Driver DriverInstance
    {
        get
        {
            if (_driver == null)
            {
                var go = new GameObject("[HexFlipAnimator]");
                go.hideFlags = HideFlags.HideAndDontSave;
                UnityEngine.Object.DontDestroyOnLoad(go);
                _driver = go.AddComponent<Driver>();
            }
            return _driver;
        }
    }

    // =============== 对外 API：规则六边形（半径 + 边索引） ===============

    public static Coroutine PlayHexFlip(
        Transform target,
        Plane spacePlane,
        float radius,
        int edgeIndex,
        float totalAngle = 180f,
        float duration = 0.6f,
        AnimationCurve ease = null,
        bool interruptIfRunning = true,
        Action onStart = null,
        Action onComplete = null
    )
    {
        if (target == null) throw new ArgumentNullException(nameof(target));
        ease ??= AnimationCurve.EaseInOut(0, 0, 1, 1);

        // 计算当前“边”的两个端点（世界坐标）
        (Vector3 aWorld, Vector3 bWorld) = GetEdgeWorldFromRegularHex(target, spacePlane, radius, edgeIndex);

        return StartFlipRoutine(
            target,
            aWorld,
            bWorld,
            totalAngle,
            duration,
            ease,
            interruptIfRunning,
            onStart,
            onComplete
        );
    }

    // =============== 对外 API：通过自定义解析器（不规则模型/任意边） ===============

    // edgeResolver: 输入 target，输出 (A世界坐标, B世界坐标)
    public static Coroutine PlayFlipWithResolver(
        Transform target,
        Func<Transform, (Vector3 aWorld, Vector3 bWorld)> edgeResolver,
        float totalAngle = 180f,
        float duration = 0.6f,
        AnimationCurve ease = null,
        bool interruptIfRunning = true,
        Action onStart = null,
        Action onComplete = null
    )
    {
        if (target == null) throw new ArgumentNullException(nameof(target));
        if (edgeResolver == null) throw new ArgumentNullException(nameof(edgeResolver));
        ease ??= AnimationCurve.EaseInOut(0, 0, 1, 1);

        var (aWorld, bWorld) = edgeResolver(target);

        return StartFlipRoutine(
            target,
            aWorld,
            bWorld,
            totalAngle,
            duration,
            ease,
            interruptIfRunning,
            onStart,
            onComplete
        );
    }

    // =============== 内部通用逻辑 ===============

    private static Coroutine StartFlipRoutine(
        Transform target,
        Vector3 aWorld,
        Vector3 bWorld,
        float totalAngle,
        float duration,
        AnimationCurve ease,
        bool interruptIfRunning,
        Action onStart,
        Action onComplete
    )
    {
        // 可选：中断同一 target 的旧动画
        if (Running.TryGetValue(target, out var running) && running != null)
        {
            if (interruptIfRunning)
            {
                DriverInstance.StopCoroutine(running);
                Running[target] = null;
            }
            else
            {
                // 已有动画在跑且不允许打断，直接返回 null
                return null;
            }
        }

        var routine = DriverInstance.StartCoroutine(FlipRoutine(
            target,
            aWorld, bWorld,
            totalAngle, duration, ease,
            onStart, onComplete
        ));

        Running[target] = routine;
        return routine;
    }

    private static IEnumerator FlipRoutine(
        Transform target,
        Vector3 aWorld,
        Vector3 bWorld,
        float totalAngle,
        float duration,
        AnimationCurve ease,
        Action onStart,
        Action onComplete
    )
    {
        onStart?.Invoke();

        // 旋转中心：边的中点
        Vector3 center = (aWorld + bWorld) * 0.5f;
        // 旋转轴：边方向（世界）
        Vector3 axis = (bWorld - aWorld);
        float axisLen = axis.magnitude;
        if (axisLen < 1e-5f)
        {
            Debug.LogWarning("[HexFlipAnimator] Edge points are too close; abort.");
            yield break;
        }
        axis /= axisLen;

        float t = 0f;
        float prev = 0f;

        while (t < 1f)
        {
            t += Time.deltaTime / Mathf.Max(1e-5f, duration);
            float eased = ease.Evaluate(Mathf.Clamp01(t));
            float targetAngle = totalAngle * eased;
            float delta = targetAngle - prev;
            prev = targetAngle;

            target.RotateAround(center, axis, delta);
            yield return null;
        }

        onComplete?.Invoke();

        // 清理登记
        if (Running.ContainsKey(target))
        {
            Running[target] = null;
        }
    }

    // =============== 辅助：规则六边形（在某个主平面内） ===============

    // 规则六边形：顶点 i 的本地坐标（以 target 的本地中心为原点）
    private static Vector3 GetRegularHexLocalVertex(Plane plane, float radius, int i)
    {
        i = ((i % 6) + 6) % 6;
        float deg = i * 60f;
        float rad = deg * Mathf.Deg2Rad;

        // 基于平面决定两个分量，第三个分量为 0
        switch (plane)
        {
            case Plane.XY:
                return new Vector3(Mathf.Cos(rad) * radius, Mathf.Sin(rad) * radius, 0f);
            case Plane.XZ:
                return new Vector3(Mathf.Cos(rad) * radius, 0f, Mathf.Sin(rad) * radius);
            case Plane.YZ:
                return new Vector3(0f, Mathf.Cos(rad) * radius, Mathf.Sin(rad) * radius);
            default:
                return Vector3.zero;
        }
    }

    // 获取规则六边形的第 edgeIndex 条边（顶点 i 到 i+1）的世界坐标端点
    private static (Vector3 aWorld, Vector3 bWorld) GetEdgeWorldFromRegularHex(Transform target, Plane plane, float radius, int edgeIndex)
    {
        int i = ((edgeIndex % 6) + 6) % 6;
        int j = (i + 1) % 6;

        Vector3 aLocal = GetRegularHexLocalVertex(plane, radius, i);
        Vector3 bLocal = GetRegularHexLocalVertex(plane, radius, j);

        Vector3 aWorld = target.TransformPoint(aLocal);
        Vector3 bWorld = target.TransformPoint(bLocal);
        return (aWorld, bWorld);
    }
}