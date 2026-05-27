using System.Collections;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;

public class TileItem : MonoBehaviour
{
    public int spId;
    public int layer;
    public Sprite[] tileSprites;
    Image icon;
    Image bg;
    [HideInInspector]
    public Vector3 oriScale;
    private Vector3 oriPos;
    private Transform oriParent;
    private int oriSiblingIndex;
    private int oriOrder = int.MinValue;
    [HideInInspector]
    public RectTransform rectTransform;
    Tween clickTween = null;
    Tween floatTween = null;
    Tween shakeTween = null;
    void Awake()
    {
        InitItem();
    }

    public void InitItem()
    {
        rectTransform = transform.GetComponent<RectTransform>();
        bg = transform.GetChild(0).GetComponent<Image>();
        icon = transform.GetChild(1).GetComponent<Image>();
        
        // 关键修复：重置颜色为白色（1.0 亮度）
        SetBrightness(1f);
        
        UpdateContent();
        oriScale = transform.localScale;
        oriParent = transform.parent;
        oriSiblingIndex = transform.GetSiblingIndex();
        oriPos = transform.position;
    }

    void OnValidate()
    {
        if (icon == null)
        {
            bg = transform.GetChild(0).GetComponent<Image>();
            icon = transform.GetChild(1).GetComponent<Image>();
        }
        UpdateContent();
    }

    public void SetPos(Vector3 pos)
    {
        transform.position = pos;
        oriPos = transform.position;
    }

    public void UpdateContent()
    {
        if (spId < tileSprites.Length)
        {
            icon.sprite = tileSprites[spId];
            
        }
        else
        {
            Debug.LogError("check the id and sps!");
        }
    }

    public void ResetPos()
    {
        transform.DOMoveX(oriPos.x, 0.2f);
    }

    public void ResetScale()
    {
        transform.localScale = oriScale;
    }

    public void DoShake()
    {
        transform.DOShakePosition(0.2f, 0.1f, 25, 360, false, false);
    }

    public void SetBrightness(float intensity)
    {
        intensity = Mathf.Clamp01(intensity);
        Color color = new Color(intensity, intensity, intensity, 1f);
        if (bg != null) bg.color = color; // 同时设置背景
        if (icon != null) icon.color = color;     // 同时设置图标
    }

    public void DoUp()
    {
        if (layer != GameLogic.Instance.currentActiveLayer){
            return;
        }
        // Kill所有动画，包括缩放动画
        transform.DOKill();

        transform.DOScale(oriScale, 0.2f).SetEase(Ease.OutBack);

        // 销毁漂浮动画
        if (floatTween != null)
        {
            floatTween.Kill();
            floatTween = null;
        }
        if (shakeTween != null)
        {
            shakeTween.Kill();
            shakeTween = null;
        }
        ResetParent();
    }

    public void DoDown()
    {
        if (layer != GameLogic.Instance.currentActiveLayer){
            return;
        }
        transform.SetParent(transform.parent.parent);
        transform.SetAsLastSibling();
        transform.DOScale(oriScale * 1.2f, 0.2f).SetEase(Ease.OutBack).OnComplete(() =>
        {
            Vector3 currentPos = transform.localPosition;
            // 创建漂浮缩放循环动画
            floatTween = transform.DOScale(oriScale * 1.25f, 0.8f).SetLoops(-1, LoopType.Yoyo).SetEase(Ease.InOutSine);
            // 创建上下左右晃动循环动画
            Sequence shakeSequence = DOTween.Sequence();
            shakeSequence.Append(transform.DOLocalMove(currentPos + new Vector3(3f, 3f, 0), 1f).SetEase(Ease.InOutSine))
                        .Append(transform.DOLocalMove(currentPos + new Vector3(-3f, 3f, 0), 1f).SetEase(Ease.InOutSine))
                        .Append(transform.DOLocalMove(currentPos + new Vector3(-3f, -3f, 0), 1f).SetEase(Ease.InOutSine))
                        .Append(transform.DOLocalMove(currentPos + new Vector3(3f, -3f, 0), 1f).SetEase(Ease.InOutSine))
                        .SetLoops(-1, LoopType.Yoyo);
            shakeTween = shakeSequence;
        });
    }

    public void DoClick()
    {   
        if (layer != GameLogic.Instance.currentActiveLayer){
            return;
        }
        Select();
    }

    public void Select()
    {
        AudioMgr.Instance.Play("Click", AudioMgr.AudioType.Effect);
        GameConfig.Instance.PlayBGM();
        GameConfig.Instance.OpRecord();
        GameConfig.Instance.AddTargetStepCount();
        GameLogic.Instance.SelectItem(this);
    }

    public void SetOrder(int order)
    {
        if (oriOrder == int.MinValue)
        {
            oriOrder = order;
        }
    }

    void ResetParent()
    {
        transform.SetParent(oriParent);
        transform.SetSiblingIndex(oriSiblingIndex);
    }
}
