using System.Collections;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;

public class StarMgr : MonoSingleton<StarMgr>
{
    Transform starTrans;
    Text starCountTxt;
    int starCount = 0;

    void Start()
    {
        starTrans = transform.GetChild(1);
        starCountTxt = transform.GetChild(2).GetComponent<Text>();
        starCountTxt.text = starCount.ToString();
    }

    public void DoStarFlyEffect(Vector3 startWorldPos, GameObject star)
    {
        star.transform.SetParent(starTrans);
        star.transform.SetAsLastSibling();
        star.transform.position = startWorldPos;
        star.transform.DOScale(Vector3.one, 0.4f).SetEase(Ease.Linear);
        star.transform.DOLocalMove(Vector3.zero, 0.5f).OnComplete(() =>
        {
            ObjectPoolManager.Instance.Release(star.name, star);
            AudioMgr.Instance.Play("Star", AudioMgr.AudioType.Effect);
            //飞向星星 并+1
            AddStar();
        }).SetEase(Ease.InCubic);
    }

    void AddStar()
    {
        starCount++;
        starCountTxt.text = starCount.ToString();
        EffectMgr.Instance.ShowBreakEffect(starTrans.position, transform.GetChild(0));
        starTrans.DOKill();
        starTrans.localScale = Vector3.one;
        starTrans.DOScale(Vector3.one * 1.2f, 0.1f).SetLoops(2, LoopType.Yoyo);
    }
}
