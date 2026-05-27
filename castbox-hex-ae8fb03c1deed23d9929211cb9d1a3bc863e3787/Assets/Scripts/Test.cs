using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

public class Test : MonoBehaviour
{
    public Transform hexTransform;
    public void DoTest()
    {
        // 规则六边形（XZ 平面），半径 r，沿第 i 条边翻转 180°
        HexFlipAnimator.PlayHexFlip(
            target: hexTransform,
            spacePlane: HexFlipAnimator.Plane.XZ,
            radius: 0.987f,
            edgeIndex: 2,
            totalAngle: 180f,
            duration: 1f
        );
    }

    public void DoTest1()
    {
        // 1) 沿当前边 0 连续翻两次（每次 180°）
        HexFlipQueue.PlaySequence(
            target: hexTransform,
            plane: HexFlipQueue.Plane.XZ,
            radius: 1.0f,
            steps: new[]
            {
        new HexFlipQueue.Step(edgeIndex: 0, angle: 180f, duration: 0.4f),
        new HexFlipQueue.Step(edgeIndex: 0, angle: 180f, duration: 0.4f),
            }
        );
    }

    public void DoTest2()
    {
        // 2) 沿边 0 -> 边 1 -> 边 2 连续翻（可模拟“向前滚动”跨边推进）
        HexFlipQueue.PlaySequence(
            target: hexTransform,
            plane: HexFlipQueue.Plane.XZ,
            radius: 0.987f,
            steps: new[]
            {
        new HexFlipQueue.Step(1, 180f, 0.35f),
        new HexFlipQueue.Step(4, -180f, 0.35f),
        new HexFlipQueue.Step(1, 180f, 0.35f),
        new HexFlipQueue.Step(4, -180f, 0.35f),
            },
            ease: AnimationCurve.EaseInOut(0, 0, 1, 1)
        );
    }

    public void DoTest3()
    {
        // 3) 在原有序列播放中，动态追加后续动作
        HexFlipQueue.Enqueue(
            target: hexTransform,
            plane: HexFlipQueue.Plane.XZ,
            radius: 1.0f,
            step: new HexFlipQueue.Step(3, 180f, 0.35f) // 会接在当前序列末尾
        );
    }
}
