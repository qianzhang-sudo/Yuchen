using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DG.Tweening;
using UnityEngine;

public class GameLogic : MonoSingleton<GameLogic>
{
    List<TileItem> tileItems;
    private Dictionary<int, List<TileItem>> layerDict = new Dictionary<int, List<TileItem>>();
    private Dictionary<TileItem, List<TileItem>> blockDict = new Dictionary<TileItem, List<TileItem>>();
    public int currentActiveLayer = 0;
    public float brightness_decrement=0.3f;
    public float brightness_minimum=0.3f;
    [HideInInspector]
    public TileSlots tileSlots;
    private List<int> tileIds = new List<int>();
    public const int MatchCount = 3;
    const int MaxSlotCount = 6;
    

    void Start()
    {
        InitItems();
        InitBlockDict();
        InitSlotData();
        RefreshAllTilesVisual();
        Debug.Log($"currentActiveLayer: {currentActiveLayer}");
    }

    void InitItems()
    {
        tileItems = new List<TileItem>(GetComponentsInChildren<TileItem>());
        foreach (var item in tileItems)
        {
            if (!layerDict.TryGetValue(item.layer, out var list))
            {
                list = new List<TileItem>();
                layerDict[item.layer] = list;
            }
            list.Add(item);
        }

        foreach (var items in layerDict.Values)
        {
            items.Sort((a, b) =>
            {
                int yCompare = b.transform.position.y.CompareTo(a.transform.position.y);
                return yCompare != 0 ? yCompare : a.transform.position.x.CompareTo(b.transform.position.x);
            });

            for (int i = 0; i < items.Count; i++)
            {
                var item = items[i];
                item.SetOrder(item.layer * 1000 + i); // 可继续保留逻辑顺序号
                item.transform.SetSiblingIndex(i); // 实际在父层级里的顺序
            }
        }

        if (layerDict.Count > 0)
        {
            currentActiveLayer = layerDict.Keys.Max();
        }
    }

    void InitBlockDict()
    {
        blockDict.Clear();

        foreach (var item in tileItems)
        {
            var rect = item.rectTransform; // 用于UI的RectTransform
            if (rect == null) continue;

            var blocks = new List<TileItem>();
            Rect bounds = GetWorldRect(rect);

            foreach (var other in tileItems)
            {
                if (item == other || other.layer <= item.layer) continue;

                var otherCol = other.rectTransform;
                if (otherCol == null) continue;

                Rect otherBounds = GetWorldRect(otherCol);
                if (bounds.Overlaps(otherBounds))
                {
                    blocks.Add(other);
                }
            }

            if (blocks.Count > 0)
            {
                blockDict[item] = blocks;
                // item.SetGray(true); // 废弃物理遮挡变灰
            }
        }
    }

    void InitSlotData()
    {
        //tileIds.Add(0);
        //tileIds.Add(0);
        //tileSlots.AddSlot(0, Vector3.zero, false);
        //tileSlots.AddSlot(0, Vector3.zero, false);
    }

    /// <summary>
    /// 获取RectTransform在世界坐标中的矩形范围
    /// </summary>
    private Rect GetWorldRect(RectTransform rectTransform)
    {
        Vector3[] corners = new Vector3[4];
        rectTransform.GetWorldCorners(corners);
        Vector3 bottomLeft = corners[0];
        Vector3 topRight = corners[2];
        return new Rect(bottomLeft.x, bottomLeft.y,
                        topRight.x - bottomLeft.x,
                        topRight.y - bottomLeft.y);
    }

    public void SelectItem(TileItem item)
    {
       
        if (!CheckTilesIsMax())
        {
            tileIds.Add(item.spId);
            tileSlots.AddSlot(item.spId, item.transform.position, true);
            RemoveItem(item);
            //item.gameObject.SetActive(false);
            ObjectPoolManager.Instance.Release(tileSlots.tilePrefab.name, item.gameObject);
        }
        else
        {
            Utils.OpenStore();
        }
        
       
    }

    void RemoveItem(TileItem item)
    {
        tileItems.Remove(item);

        foreach (var blocks in blockDict.Values)
            blocks.Remove(item);

        blockDict.Remove(item);

        if (layerDict.TryGetValue(item.layer, out var layerList))
        {
            layerList.Remove(item);
            if (layerList.Count == 0 && item.layer == currentActiveLayer)
            {
                layerDict.Remove(item.layer);
                if (layerDict.Count > 0)
                {
                    currentActiveLayer = layerDict.Keys.Max();
                    Debug.Log($"Layer {item.layer} cleared! New active layer: {currentActiveLayer}");
                    RefreshAllTilesVisual();
                }
                else
                {
                    currentActiveLayer = -1;
                    Debug.Log("All layers cleared!");
                }
            }
        }
    }

    public void RefreshAllTilesVisual()
    {
        foreach (var item in tileItems)
        {
            // 亮度计算：最高层为 1.0，每往下一层减少 0.2
            // 公式：1.0 - (当前活跃层 - 方块层) * 0.2，设置最小亮度为 0.3
            float intensity = Mathf.Max(1f - (currentActiveLayer - item.layer) * brightness_decrement, brightness_minimum);
            item.SetBrightness(intensity);
        }
    }

    bool CheckUpHasItem(TileItem item)
    {
        if (!blockDict.TryGetValue(item, out var blocks)) return false;

        int itemLayer = item.layer;
        foreach (var block in blocks)
        {
            if (block.layer > itemLayer)
                return true;
        }
        return false;
    }

    bool CheckTilesIsMax()
    {
        return tileIds.Count >= MaxSlotCount || tileSlots.CurrentSlotItemCount >= MaxSlotCount;
    }

    //检测配对，如果满足则返回id，不满足为-1
    public List<int> MatchTiles()
    {
        List<int> targetIds = new List<int>();
        foreach (var id in tileIds)
        {
            var idCount = tileIds.Count(tempId => tempId == id) / MatchCount;
            if (targetIds.Contains(id)) continue;
            for (int i = 0; i < idCount; i++)
            {
                targetIds.Add(id);
                GameConfig.Instance.AddTargetCompleteCount();
            }
        }
        if (targetIds.Count > 0)
        {
            for (int i = 0; i < targetIds.Count; i++)
            {
                int id = targetIds[i];
                int removeCount = 0;
                for (int j = tileIds.Count - 1; j >= 0; j--)
                {
                    if (removeCount < MatchCount && targetIds.Contains(tileIds[j]))
                    {
                        tileIds.RemoveAt(j);
                        removeCount++;
                    }
                }
            }
        }
        return targetIds;
    }
}