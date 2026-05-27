using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;

public class BasePanel : MonoBehaviour
{
    public List<GameObject> btns;
    private Tween breathingTween;
    private Vector3 baseScale;

    void Start()
    {
        StartBreathingAnim();
        btns.ForEach(obj =>
        {
            DoBtnAnim(obj);
        });
    }

    private void StartBreathingAnim()
    {
        baseScale = transform.localScale;
        if (GameLogic.Instance == null || !GameLogic.Instance.panelBreathingEnabled)
        {
            return;
        }

        float targetScale = Mathf.Max(0.01f, GameLogic.Instance.panelBreathingScale);
        float duration = Mathf.Max(0.01f, GameLogic.Instance.panelBreathingDuration);
        breathingTween?.Kill();
        Vector3 breathingTargetScale = Vector3.Scale(baseScale, Vector3.one * targetScale);
        breathingTween = transform
            .DOScale(breathingTargetScale, duration)
            .SetEase(Ease.InOutSine)
            .SetLoops(-1, LoopType.Yoyo);
    }

    public void RefreshBreathingBaseScale()
    {
        StartBreathingAnim();
    }

    private void OnDisable()
    {
        breathingTween?.Kill();
        transform.localScale = baseScale;
    }

    void DoBtnAnim(GameObject btn)
    {
        if (btn == null) return;
        Vector3 targetScale = Vector3.Scale(btn.transform.localScale, Vector3.one * 1.2f);
        btn.transform.DOScale(targetScale, 0.3f).SetEase(Ease.InOutQuad).SetLoops(4, LoopType.Yoyo).OnComplete(() =>
        {
            GameServices.Timer.CreateTimer(6f, () =>
            {
                DoBtnAnim(btn);
            });
        });
    }

    public void Download()
    {
        Utils.OpenStore();
    }
}