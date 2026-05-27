using System.Collections;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;

public class TileSlots : MonoBehaviour
{
    public GameObject tilePrefab;
    public GameObject starPrefab;
    private List<Transform> slotTrans = new List<Transform>();
    private List<SlotInfo> slotCache = new List<SlotInfo>();
    public int CurrentSlotItemCount => slotCache.Count;
    struct SlotInfo
    {
        public int id;
        public TileItem tileItem;
    }

    void Awake()
    {
        InitSlots();
    }

    void OnEnable()
    {
        GameLogic.Instance.tileSlots = this;
    }

    void OnDisable()
    {
        GameLogic.Instance.tileSlots = null;
    }

    void InitSlots()
    {
        var slotsParent = transform.GetChild(0);
        for (int i = 0; i < slotsParent.childCount; i++)
        {
            slotTrans.Add(slotsParent.GetChild(i));
        }
    }

    public void AddSlot(int id, Vector3 oriPos, bool isAnim)
    {
        var insertIndex = -1;
        for (int i = 0; i < slotCache.Count; i++)
        {
            if (slotCache[i].id == id)
            {
                insertIndex = i;
                break;
            }
        }
        bool isNeedMove = false;
        if (insertIndex == -1)
        {
            insertIndex = slotCache.Count;
        }
        else
        {
            //insert后的向后位移
            isNeedMove = true;
        }
        var item = ObjectPoolManager.Instance.Get(tilePrefab.name, tilePrefab, transform);
        item.name = tilePrefab.name;
        item.transform.SetAsLastSibling();
        item.GetComponent<Image>().raycastTarget = false;
        item.SetActive(true);
        if (isAnim)
        {
            item.transform.position = oriPos;
            item.transform.localScale = Vector3.one;
            item.transform.DOScale(Vector3.one * 0.75f, 0.25f);
            item.transform.DOMove(slotTrans[insertIndex].position, 0.3f).SetEase(Ease.Linear).OnComplete(() =>
            {
                AudioMgr.Instance.Play("Put", AudioMgr.AudioType.Effect);
            });
        }
        else
        {
            item.transform.position = slotTrans[insertIndex].position;
            item.transform.localScale = Vector3.one * 0.75f;
        }

        ReadyToMatch();
        var tileItem = item.GetComponent<TileItem>();
        tileItem.layer = GameLogic.Instance.currentActiveLayer;
        tileItem.spId = id;
        tileItem.InitItem();
        slotCache.Insert(insertIndex, new SlotInfo()
        {
            id = id,
            tileItem = tileItem,
        });

        if (isNeedMove)
        {
            for (int i = insertIndex + 1; i < slotCache.Count; i++)
            {
                MoveSlot(i, isAnim);
            }
        }
    }

    int timerId = -1;
    void ReadyToMatch()
    {
        if (timerId != -1)
        {
            TimerMgr.Instance.RemoveTimer(timerId);
        }

        timerId = TimerMgr.Instance.CreateNewTimer(0.3f, () =>
        {
            MatchTiles();
            timerId = -1;
        });
    }

    void MoveSlot(int index, bool isAnim)
    {
        slotCache[index].tileItem.transform.localScale = Vector3.one * 0.75f;
        if (isAnim)
        {
            slotCache[index].tileItem.transform.DOKill();
            slotCache[index].tileItem.transform.DOMove(slotTrans[index].position, 0.2f);
        }
        else
        {
            slotCache[index].tileItem.transform.position = slotTrans[index].position;
        }
    }

    //填充星星、消除、触发加分和修改地块数据
    void MatchTiles()
    {
        List<int> targetIds = GameLogic.Instance.MatchTiles();
        if (targetIds.Count > 0)
        {
            //填充星星
            FillStar();

            for (int i = 0; i < targetIds.Count; i++)
            {
                int id = targetIds[i];
                int removeCount = 0;
                //清除item
                for (int j = slotCache.Count - 1; j >= 0; j--)
                {
                    var slotInfo = slotCache[j];
                    if (slotInfo.tileItem.spId == id)
                    {
                        removeCount++;
                        var tileItem = slotInfo.tileItem;
                        EffectMgr.Instance.ShowBreakEffect(tileItem.transform.position);
                        slotInfo.tileItem.transform.DOScale(Vector3.zero, 0.15f).OnComplete(() =>
                        {
                            //清除item数据
                            ObjectPoolManager.Instance.Release(tileItem.gameObject.name, tileItem.gameObject);
                        });
                        slotCache.RemoveAt(j);
                        if (removeCount >= GameLogic.MatchCount)
                        {
                            break;
                        }
                    }
                }
            }

            TimerMgr.Instance.CreateNewTimer(0.25f, () =>
            {
                for (int i = 0; i < slotCache.Count; i++)
                {
                    MoveSlot(i, true);
                }
            });
            AudioMgr.Instance.Play("Complete", AudioMgr.AudioType.Effect);
        }
    }

    void FillStar()
    {
        for (int i = slotCache.Count; i < slotTrans.Count; i++)
        {
            var star = ObjectPoolManager.Instance.Get(starPrefab.name, starPrefab, slotTrans[i]);
            star.name = starPrefab.name;
            star.transform.SetAsLastSibling();
            star.SetActive(true);
            star.transform.localPosition = Vector3.zero;
            star.transform.localScale = Vector3.zero;
            star.transform.DOScale(Vector3.one, 0.25f).SetDelay(0.1f * (i - slotCache.Count)).OnComplete(() =>
            {
                //飞向星星 并+1
                StarMgr.Instance.DoStarFlyEffect(star.transform.position, star);
            });
        }
    }
}
