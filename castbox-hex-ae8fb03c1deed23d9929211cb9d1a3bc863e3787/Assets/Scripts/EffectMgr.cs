using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DG.Tweening;
using UnityEngine;

public class EffectMgr : MonoSingleton<EffectMgr>
{
    public GameObject itemParent;
    public GameObject guideFinger;
    public GameObject hitPrefab;
    private List<HexItem> hexItems = new List<HexItem>();
    private float guideTime = 5f;
    private float tempGuideTime;
    bool isGuideOver = false;
    public Transform hightlightLight1;
    public Transform hightlightLight2;
    public  Transform hightlighBG;


    protected override void Awake()
    {
        base.Awake();
    }

    void Start()
    {
        hexItems = itemParent.GetComponentsInChildren<HexItem>(true).ToList();
        tempGuideTime = guideTime;
        RenderSettings.ambientIntensity = -10;
    }

    void Update()
    {
        if (!isGuideOver && !guideFinger.activeSelf)
        {
            tempGuideTime -= Time.deltaTime;
            if (tempGuideTime <= 0)
            {
                tempGuideTime = guideTime;
                ShowGuide();
            }
        }
    }

    private readonly float guideFingerHeight = 5f;
    void ShowGuide()
    {
        var item = GetGuideItem();
        if (item == null)
        {
            guideFinger.SetActive(false);
            return;
        }
        var targetPos = item.transform.position;
        guideFinger.transform.position = new Vector3(targetPos.x, guideFingerHeight, targetPos.z - guideFingerHeight * 0.25f);
        guideFinger.SetActive(true);
    }

    public void HideGuide()
    {
        guideFinger.SetActive(false);
        tempGuideTime = guideTime;
        hightlightLight1.gameObject.SetActive(false);
        hightlightLight2.gameObject.SetActive(false);
        hightlighBG.gameObject.SetActive(false);

        RenderSettings.ambientLight = GameRoot.Instance.ambientColor;
        RenderSettings.ambientIntensity = GameRoot.Instance.ambientIntensity;
    }

    HexItem GetGuideItem()
    {
        foreach (var hexItem in hexItems)
        {
            if (hexItem.isComplete)
            {
                continue;
            }

            HexItem currentNeighbor = hexItem.GetNeighborByDirection(hexItem.currentDirection);
            if (currentNeighbor == null)
            {
                return hexItem;
            }
            else
            {
                while (currentNeighbor != null)
                {
                    if (!currentNeighbor.isComplete)
                    {
                        return null;
                    }
                    currentNeighbor = currentNeighbor.GetNeighborByDirection(hexItem.currentDirection);
                }
                return hexItem;
            }
        }
        isGuideOver = true;
        return null;
    }

    public void ShowHitEffect(Vector3 targetPos)
    {
        var hitEffect = ParticlePlayManager.Instance.PlayParticle(hitPrefab, targetPos, Quaternion.identity, transform);
        hitEffect.name = hitPrefab.name;
        hitEffect.SetActive(true);
        hitEffect.transform.localScale = Vector3.one * 3;
    }
}