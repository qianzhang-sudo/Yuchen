using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public static class HexFlipQueue
{
    public enum Plane { XY, XZ, YZ }
    public enum Direction { CW, CCW } // 前进时边索引推进方向

    [Serializable]
    public struct Step
    {
        public int edgeIndex;        // 0..5
        public float angle;          // 每段旋转角度（推荐 180），正负皆可
        public float duration;       // 每段时长
        public AnimationCurve ease;  // 可空，空则用默认
        public float waitBefore;     // 新增：播放本段前等待的秒数（>=0）

        public Step(int edgeIndex, float angle, float duration, AnimationCurve ease = null, float waitBefore = 0f)
        {
            this.edgeIndex = edgeIndex;
            this.angle = angle;
            this.duration = duration;
            this.ease = ease;
            this.waitBefore = Mathf.Max(0f, waitBefore);
        }
    }

    private class QueueState
    {
        public Transform target;
        public Plane plane;
        public float radius;

        public Queue<Step> steps = new Queue<Step>();
        public Coroutine runner;
        public Action onComplete;
        public AnimationCurve defaultEase;
    }

    private class Driver : MonoBehaviour { }
    private static Driver _driver;
    private static Driver DriverInstance
    {
        get
        {
            if (_driver == null)
            {
                var go = new GameObject("[HexFlipQueue]");
                go.hideFlags = HideFlags.HideAndDontSave;
                UnityEngine.Object.DontDestroyOnLoad(go);
                _driver = go.AddComponent<Driver>();
            }
            return _driver;
        }
    }

    private static readonly Dictionary<Transform, QueueState> _states = new Dictionary<Transform, QueueState>();

    // 播放一个序列（替换旧队列）
    public static void PlaySequence(
        Transform target,
        Plane plane,
        float radius,
        IEnumerable<Step> steps,
        AnimationCurve ease = null,
        Action onComplete = null
    )
    {
        if (target == null) throw new ArgumentNullException(nameof(target));
        if (steps == null) throw new ArgumentNullException(nameof(steps));

        var state = GetOrCreateState(target);
        state.target = target;
        state.plane = plane;
        state.radius = radius;
        state.defaultEase = ease ?? AnimationCurve.EaseInOut(0, 0, 1, 1);
        state.onComplete = onComplete;

        state.steps.Clear();
        foreach (var s in steps) state.steps.Enqueue(s);

        RestartRunner(state);
    }

    // 追加单步
    public static void Enqueue(
        Transform target,
        Plane plane,
        float radius,
        Step step
    )
    {
        if (target == null) throw new ArgumentNullException(nameof(target));

        var state = GetOrCreateState(target);
        state.target = target;
        state.plane = plane;
        state.radius = radius;
        if (state.defaultEase == null) state.defaultEase = AnimationCurve.EaseInOut(0, 0, 1, 1);

        state.steps.Enqueue(step);

        if (state.runner == null)
        {
            RestartRunner(state);
        }
    }

    // 按“向前滚动”自动生成 steps（每段可设置统一等待时间）
    public static void RollForward(
        Transform target,
        Plane plane,
        float radius,
        int startEdgeIndex,
        int countSteps,
        float anglePerStep = 180f,
        float durationPerStep = 0.4f,
        Direction advance = Direction.CW,
        AnimationCurve ease = null,
        Action onComplete = null,
        float waitBeforeEach = 0f
    )
    {
        var list = new List<Step>(countSteps);
        int edge = startEdgeIndex;
        for (int k = 0; k < countSteps; k++)
        {
            list.Add(new Step(edge, anglePerStep, durationPerStep, waitBefore: waitBeforeEach));
            edge = (advance == Direction.CW)
                ? (edge + 1) % 6
                : (edge + 5) % 6; // CCW
        }

        PlaySequence(target, plane, radius, list, ease, onComplete);
    }

    public static void Stop(Transform target)
    {
        if (target == null) return;
        if (_states.TryGetValue(target, out var state))
        {
            if (state.runner != null) DriverInstance.StopCoroutine(state.runner);
            state.runner = null;
            state.steps.Clear();
            state.onComplete = null;
        }
    }

    private static void RestartRunner(QueueState state)
    {
        if (state.runner != null)
        {
            DriverInstance.StopCoroutine(state.runner);
        }
        state.runner = DriverInstance.StartCoroutine(RunSequence(state));
    }

    private static IEnumerator RunSequence(QueueState state)
    {
        while (state.steps.Count > 0)
        {
            var step = state.steps.Dequeue();

            // 新增：在本段开始前等待
            if (step.waitBefore > 0f)
            {
                yield return new WaitForSeconds(step.waitBefore);
            }

            // 用规则六边形几何推导当前段的中心与轴
            var (aWorld, bWorld) = GetEdgeWorldFromRegularHex(state.target, state.plane, state.radius, step.edgeIndex);
            Vector3 center = (aWorld + bWorld) * 0.5f;
            Vector3 axis = (bWorld - aWorld);
            float axisLen = axis.magnitude;
            if (axisLen < 1e-5f) yield break;
            axis /= axisLen;

            float duration = Mathf.Max(1e-5f, step.duration);
            var ease = step.ease ?? state.defaultEase ?? AnimationCurve.EaseInOut(0, 0, 1, 1);

            float t = 0f;
            float prev = 0f;

            while (t < 1f)
            {
                t += Time.deltaTime / duration;
                float eased = ease.Evaluate(Mathf.Clamp01(t));
                float targetAngle = step.angle * eased;
                float delta = targetAngle - prev;
                prev = targetAngle;

                state.target.RotateAround(center, axis, delta);
                yield return null;
            }
        }

        state.runner = null;
        var complete = state.onComplete;
        state.onComplete = null;
        complete?.Invoke();
    }

    // 规则六边形几何
    private static Vector3 HexLocalVertex(Plane plane, float radius, int i)
    {
        i = ((i % 6) + 6) % 6;
        float deg = -i * 60f;  // 改为负号，实现顺时针
        float rad = deg * Mathf.Deg2Rad;
        switch (plane)
        {
            case Plane.XY: return new Vector3(Mathf.Cos(rad) * radius, Mathf.Sin(rad) * radius, 0f);
            case Plane.XZ: return new Vector3(Mathf.Cos(rad) * radius, 0f, Mathf.Sin(rad) * radius);
            case Plane.YZ: return new Vector3(0f, Mathf.Cos(rad) * radius, Mathf.Sin(rad) * radius);
            default: return Vector3.zero;
        }
    }

    private static (Vector3 aWorld, Vector3 bWorld) GetEdgeWorldFromRegularHex(Transform target, Plane plane, float radius, int edgeIndex)
    {
        edgeIndex += 4; //为了和hexitem同步
        int i = ((edgeIndex % 6) + 6) % 6;
        int j = (i + 1) % 6;
        Vector3 aLocal = HexLocalVertex(plane, radius, i);
        Vector3 bLocal = HexLocalVertex(plane, radius, j);
        return (target.TransformPoint(aLocal), target.TransformPoint(bLocal));
    }

    private static QueueState GetOrCreateState(Transform target)
    {
        if (!_states.TryGetValue(target, out var state))
        {
            state = new QueueState { target = target };
            _states[target] = state;
        }
        return state;
    }
}