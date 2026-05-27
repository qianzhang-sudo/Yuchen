using System;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using static HexFlipQueue;

public enum HexDirection
{
    上 = 0,
    右上 = 1,
    右下 = 2,
    下 = 3,
    左下 = 4,
    左上 = 5
}

public class HexItem : MonoBehaviour
{
    [Header("Hex Data")]
    public HexDirection currentDirection = HexDirection.上;
    public Vector2Int gridPosition;

    [Header("Neighbors")]
    public HexItem topRightNeighbor;
    public HexItem rightNeighbor;
    public HexItem bottomRightNeighbor;
    public HexItem bottomLeftNeighbor;
    public HexItem leftNeighbor;
    public HexItem topLeftNeighbor;

    private Transform arrowTransform;
    private static readonly float[] directionAngles = { 180f, 240f, 300f, 0f, 60f, 120f };
    public bool isComplete = false;
    private bool isAnimating = false; // 动画执行状态标记
    public int colorIndex;

    void Awake()
    {
        // 获取箭头子物体（第0个子物体）
        arrowTransform = GetArrowTransform();
    }

    void Start()
    {
        if (isComplete)
        {
            return;
        }

        //SyncColorIndexWithDirection();
        UpdateArrowRotation();
        UpdateColor();
    }

    private Transform GetArrowTransform()
    {
        if (transform.childCount == 0) return null;

        Transform hexRoot = transform.GetChild(0);
        if (hexRoot.childCount == 0) return null;

        Transform firstHex = hexRoot.GetChild(0);
        if (firstHex.childCount == 0) return null;

        return firstHex.GetChild(0);
    }

    void UpdateColor()
    {
        if (GameRoot.Instance == null || transform.childCount == 0)
        {
            return;
        }

        var hexaParent = transform.GetChild(0);
        if (hexaParent == null)
        {
            return;
        }

        for (int i = 0; i < hexaParent.childCount; i++)
        {
            var child = hexaParent.GetChild(i);
            for (int j = 0; j < child.childCount; j++)
            {
                var renderer = child.GetChild(j).GetComponent<Renderer>();
                if (renderer == null)
                {
                    continue;
                }

                var mat = Application.isPlaying ? renderer.material : renderer.sharedMaterial;
                if (mat == null)
                {
                    continue;
                }

                mat.SetFloat("_Metallic", GameRoot.Instance.matMetal);
                mat.SetFloat("_Glossiness", GameRoot.Instance.matSmooth);
                if (GameRoot.Instance.isUseColorIndex &&
                    GameRoot.Instance.hexaColors != null &&
                    GameRoot.Instance.hexaColors.Length > 0 &&
                    j == child.childCount - 1)
                {
                    int safeIndex = Mathf.Clamp(colorIndex, 0, GameRoot.Instance.hexaColors.Length - 1);
                    mat.color = GameRoot.Instance.hexaColors[safeIndex];
                }
            }
        }
    }

    public void SetDirection(HexDirection direction)
    {
        currentDirection = direction;
        //SyncColorIndexWithDirection();
        UpdateArrowRotation();
        if (Application.isPlaying && !isComplete)
        {
            UpdateColor();
        }
    }

    private void SyncColorIndexWithDirection()
    {
        colorIndex = (int)currentDirection;
    }

    void UpdateArrowRotation()
    {
        if (arrowTransform != null)
        {
            float angle = directionAngles[(int)currentDirection];
            arrowTransform.localRotation = Quaternion.Euler(0, angle, 0);
        }
    }

    public HexItem GetNeighborByDirection(HexDirection direction)
    {
        switch (direction)
        {
            case HexDirection.上: return topRightNeighbor;
            case HexDirection.右上: return rightNeighbor;
            case HexDirection.右下: return bottomRightNeighbor;
            case HexDirection.下: return bottomLeftNeighbor;
            case HexDirection.左下: return leftNeighbor;
            case HexDirection.左上: return topLeftNeighbor;
            default: return null;
        }
    }

    public void SetNeighbor(HexDirection direction, HexItem neighbor)
    {
        switch (direction)
        {
            case HexDirection.上: topRightNeighbor = neighbor; break;
            case HexDirection.右上: rightNeighbor = neighbor; break;
            case HexDirection.右下: bottomRightNeighbor = neighbor; break;
            case HexDirection.下: bottomLeftNeighbor = neighbor; break;
            case HexDirection.左下: leftNeighbor = neighbor; break;
            case HexDirection.左上: topLeftNeighbor = neighbor; break;
        }
    }

    public void RemoveFromNeighbors()
    {
        HexItem[] neighbors = { topRightNeighbor, rightNeighbor, bottomRightNeighbor,
                               bottomLeftNeighbor, leftNeighbor, topLeftNeighbor };
        HexDirection[] oppositeDirections = { HexDirection.下, HexDirection.左下, HexDirection.左上,
                                              HexDirection.上, HexDirection.右上, HexDirection.右下 };

        for (int i = 0; i < neighbors.Length; i++)
        {
            if (neighbors[i] != null)
            {
                neighbors[i].SetNeighbor(oppositeDirections[i], null);
            }
        }
    }

    private void OnMouseDown()
    {
        GameRoot.Instance.PlayBGM();
        // 如果动画正在执行，直接返回
        if (isComplete)
        {
            return;
        }

        TryRemove();
    }

    bool TryRemove()
    {
        GameRoot.Instance.AddTargetStepCount();
        EffectMgr.Instance.HideGuide();
        HexItem currentNeighbor = GetNeighborByDirection(currentDirection);

        // 如果方向上没有邻居，直接移除成功
        if (currentNeighbor == null)
        {
            ShowMoveAnim(currentDirection, 1);
            RemoveSuccess();
            return true;
        }
        else
        {
            List<HexItem> chainedItems = new List<HexItem> { this };
            bool isFail = false;
            while (currentNeighbor != null)
            {
                chainedItems.Add(currentNeighbor);
                // 如果邻居的方向不一致，移除失败
                if (!currentNeighbor.isComplete)
                {
                    isFail = true;
                }
                currentNeighbor = currentNeighbor.GetNeighborByDirection(currentDirection);
            }

            if (isFail)
            {
                RemoveFailed(chainedItems);
            }
            else
            {
                ShowMoveAnim(currentDirection, chainedItems.Count);
                RemoveSuccess();
            }

            return !isFail;
        }
    }

    void RemoveSuccess()
    {
        isComplete = true;
        // 通知游戏管理器
        if (GameRoot.Instance != null)
        {
            GameRoot.Instance.AddTargetCompleteCount();
        }
    }

    void ShowMoveAnim(HexDirection dir, int count, Action<Transform> onOnceComplete = null, Action<Transform> onEveryComplete = null)
    {
        AudioMgr.Instance.Play("flip");
        int hexCount = transform.GetChild(0).childCount;
        bool isExeComplete = false;
        transform.GetChild(0).GetChild(0).GetChild(0).gameObject.SetActive(false);
        for (int i = hexCount - 1; i >= 0; i--)
        {
            var realIndex = hexCount - 1 - i;
            var hex = transform.GetChild(0).GetChild(i);
            hex.position = GameRoot.Instance.GetHexPosInfo(hex);
            hex.rotation = GameRoot.Instance.GetHexRotInfo(hex);
            TimerMgr.Instance.CreateNewTimer(realIndex * 0.15f, () =>
            {
                List<Step> steps = new();
                for (int j = 0; j < count; j++)
                {
                    bool isReverse = j % 2 == 1;
                    bool isEnd = (j == count - 1) && onOnceComplete != null;
                    steps.Add(new Step((isReverse ? 3 : 0) + (int)dir, (isReverse ? -1 : 1) * (isEnd ? 120f : 180f), isEnd ? 0.12f : 0.18f, AnimationCurve.Linear(0, 0, 1, 1)));
                }
                HexFlipQueue.PlaySequence(
                    target: hex,
                    plane: HexFlipQueue.Plane.XZ,
                    radius: 0.987f,
                    steps: steps,
                    ease: AnimationCurve.Linear(0, 0, 1, 1),
                    onComplete: () =>
                    {
                        if (onEveryComplete != null)
                        {
                            onEveryComplete(hex);
                        }
                        if (onOnceComplete == null)
                        {
                            hex.DOScale(0f, 0.5f).SetEase(Ease.Linear).OnComplete(() =>
                            {
                                hex.gameObject.SetActive(false);
                            });
                            hex.DOMoveY(-5f, 0.5f).SetEase(Ease.Linear);
                        }
                        else if (!isExeComplete)
                        {
                            isExeComplete = true;
                            onOnceComplete(hex);
                        }
                    }
                    );
            });
        }
    }

    void RemoveFailed(List<HexItem> failItems)
    {
        // 播放失败效果
        //如果点击了方向后续是连接的，则波浪，如果有空则移动并弹回，被撞击部分播放波浪
        List<HexItem> waveList = new List<HexItem> { failItems[0] };
        List<HexItem> moveList = new List<HexItem> { failItems[0] };
        if (!failItems[1].isComplete)
        {
            for (int i = 1; i < failItems.Count; i++)
            {
                if (!failItems[i].isComplete)
                {
                    waveList.Add(failItems[i]);
                }
                else
                {
                    break;
                }
            }
            ShowWaveAnim(waveList, true);
        }
        else
        {
            if (isAnimating)
            {
                return;
            }
            isAnimating = true;
            bool isStartRecord = false;
            waveList.Clear();
            for (int i = 1; i < failItems.Count; i++)
            {
                if (failItems[i].isComplete)
                {
                    if (isStartRecord)
                    {
                        break;
                    }
                    moveList.Add(failItems[i]);
                }
                else
                {
                    if (!isStartRecord)
                    {
                        isStartRecord = true;
                    }
                    waveList.Add(failItems[i]);
                }
            }

            ShowMoveAnim(currentDirection, moveList.Count, (hex) =>
            {
                ShowWaveAnim(waveList);
                //撞击特效
                var targetPos = new Vector3(hex.position.x, hex.position.y + 1.7f, hex.position.z);
                EffectMgr.Instance.ShowHitEffect(targetPos);
            }
            , (hex) =>
            {
                //回弹动画 - 直接对hex执行回弹动画
                ShowBounceBackAnimForHex(hex, GameRoot.Instance.GetHexPosInfo(hex), GameRoot.Instance.GetHexRotInfo(hex));
            });
        }
    }

    void ShowBounceBackAnimForHex(Transform hex, Vector3 originalPosition, Quaternion originalRotation)
    {
        // 直接对单个hex对象执行回弹动画
        float duration = 0.6f;

        // 记录当前位置作为起始点
        Vector3 startPosition = hex.position;

        // 计算抛物线最高点
        Vector3 jumpPeak = startPosition + Vector3.up * 2.5f;

        // 使用记录的原始世界坐标作为目标位置
        Vector3 targetPosition = originalPosition;

        // 创建路径点数组
        Vector3[] path = new Vector3[] {
             jumpPeak,
             targetPosition
         };

        // 抛物线运动
        hex.DOPath(path, duration, PathType.CatmullRom)
            .SetEase(Ease.OutQuad)
            .OnComplete(() =>
            {
                // 恢复到原始世界坐标和旋转
                hex.position = originalPosition;
                hex.rotation = originalRotation;
            });

        // 反向旋转动画 - 使用相反的方向
        int reverseDirection = ((int)currentDirection + 3) % 6; // 获取相反方向
        List<Step> bounceSteps = new List<Step>();

        // 添加多次旋转以产生飞行中的旋转效果
        for (int k = 0; k < 3; k++)
        {
            bounceSteps.Add(new Step(reverseDirection, 180f, duration / 3f, AnimationCurve.Linear(0, 0, 1, 1)));
        }

        HexFlipQueue.PlaySequence(
             target: hex,
             plane: HexFlipQueue.Plane.XZ,
             radius: 0.987f,
             steps: bounceSteps,
             ease: AnimationCurve.EaseInOut(0, 0, 1, 1),
             onComplete: () =>
             {
                 // 恢复到原始世界坐标和旋转
                 hex.position = originalPosition;
                 hex.rotation = originalRotation;
                 if (hex.transform.childCount > 1)
                 {
                     hex.transform.GetChild(0).gameObject.SetActive(true);
                 }

                 if (hex.GetSiblingIndex() == 0)
                 {
                     isAnimating = false; // 回弹动画完成时重置标记
                 }
             }
         );
    }

    void ShowWaveAnim(List<HexItem> failItems, bool isEndAnim = false)
    {
        AudioMgr.Instance.Play("hit");
        // 波浪效果
        int hexCount = transform.GetChild(0).childCount;
        var oriAngle = 60;
        var subAngle = 10;
        for (int i = 0; i < failItems.Count; i++)
        {
            int index = i;
            TimerMgr.Instance.CreateNewTimer(index * 0.1f, () =>
            {
                oriAngle = oriAngle <= 0 ? 0 : oriAngle;
                var item = failItems[index];
                for (int j = hexCount - 1; j >= 0; j--)
                {
                    var tempJ = j;
                    var hex = item.transform.GetChild(0).GetChild(tempJ);
                    hex.position = GameRoot.Instance.GetHexPosInfo(hex);
                    hex.rotation = GameRoot.Instance.GetHexRotInfo(hex);
                    HexFlipQueue.PlaySequence(
                        target: hex,
                        plane: HexFlipQueue.Plane.XZ,
                        radius: 0.987f,
                        steps: new[]{
                            new Step((int)currentDirection,oriAngle,0.175f,AnimationCurve.Linear(0, 0, 1, 1)),
                            new Step((int)currentDirection,-oriAngle,0.175f,AnimationCurve.Linear(0, 0, 1, 1)),
                            },
                        ease: AnimationCurve.Linear(0, 0, 1, 1),
                        onComplete: () =>
                        {
                            hex.position = GameRoot.Instance.GetHexPosInfo(hex);
                            hex.rotation = GameRoot.Instance.GetHexRotInfo(hex);
                            if (hex.transform.childCount > 1)
                            {
                                hex.transform.GetChild(0).gameObject.SetActive(true);
                            }
                            item.isAnimating = false;
                        }
                    );
                }
                oriAngle -= subAngle;
            });
        }
    }
}