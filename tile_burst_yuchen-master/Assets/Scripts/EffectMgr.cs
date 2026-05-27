using System.Collections;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;

public class EffectMgr : MonoSingleton<EffectMgr>
{
    public GameObject breakObj;
    public GameObject guideObj;
    public GameObject guideTarget;

    void Start()
    {
        ShowGuideEffect();
    }

    void Update()
    {
        if (guideObj.activeInHierarchy && guideTarget != null)
        {
            guideObj.transform.position = guideTarget.transform.position;
        }
    }

    public void ShowBreakEffect(Vector3 worldPos, Transform parent = null)
    {
        var obj = ObjectPoolManager.Instance.Get(breakObj.name, breakObj, parent == null ? transform : parent);
        obj.name = breakObj.name;
        obj.transform.position = worldPos;
        obj.transform.localScale = Vector3.one * 0.5f;
        obj.SetActive(true);
        obj.GetComponent<Animator>().Play("StarEffect");

        TimerMgr.Instance.CreateNewTimer(0.6f, () =>
        {
            ObjectPoolManager.Instance.Release(breakObj.name, obj);
        });
    }

    public void ShowGuideEffect()
    {
        guideObj.SetActive(true);
    }

    public void HideGuide()
    {
        guideObj.SetActive(false);
    }
}
