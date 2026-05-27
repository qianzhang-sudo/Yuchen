using System.Collections;
using System.Collections.Generic;
using System;
using System.IO;
using System.Text;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.EventSystems;
using UnityEngine.Networking;

public class TileItem : MonoBehaviour, IPointerClickHandler
{
    private const string DebugLogPath = "/Users/yuchenhuang/unity_porjects/projects/majiang/.cursor/debug-9faeb8.log";
    private const string DebugSessionId = "9faeb8";
    private const string DebugRunId = "playworks-compare";

    public int spId;
    public int layer;
    public Sprite[] tileSprites;
    public Image icon;
    [HideInInspector]
    public Vector3 oriScale;
    public bool isSelected=false;
    private Vector3 oriPos;
    private Vector3 oriLocalPos;
    private Transform oriParent;
    private int oriSiblingIndex;
    private int oriOrder = int.MinValue;
    [HideInInspector]
    public RectTransform rectTransform;
    public Dictionary<string, int> nameToIndex = new Dictionary<string, int>();
    Tween floatTween = null;
    Tween shakeTween = null;
    public GameObject highlightObj;
    private Image highlightImage;

    [Serializable]
    private class DebugPayload
    {
        public string sessionId;
        public string runId;
        public string hypothesisId;
        public string location;
        public string message;
        public string data;
        public long timestamp;
    }

    private void DebugLog(string hypothesisId, string location, string message, string data)
    {
        // #region agent log
        var payload = new DebugPayload
        {
            sessionId = DebugSessionId,
            runId = DebugRunId,
            hypothesisId = hypothesisId,
            location = location,
            message = message,
            data = data,
            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        };
        try
        {
            string json = JsonUtility.ToJson(payload);
            File.AppendAllText(DebugLogPath, json + Environment.NewLine);
            StartCoroutine(SendDebugLogToServer(json));
        }
        catch { }
        // #endregion
    }

    private IEnumerator SendDebugLogToServer(string json)
    {
        // #region agent log
        using (UnityWebRequest request = new UnityWebRequest("http://127.0.0.1:7479/ingest/08dc79ec-45cf-4c0c-abd3-87ed7250d982", "POST"))
        {
            byte[] bodyRaw = Encoding.UTF8.GetBytes(json);
            request.uploadHandler = new UploadHandlerRaw(bodyRaw);
            request.downloadHandler = new DownloadHandlerBuffer();
            request.SetRequestHeader("Content-Type", "application/json");
            request.SetRequestHeader("X-Debug-Session-Id", DebugSessionId);
            yield return request.SendWebRequest();
        }
        // #endregion
    }

    private static float SafeAbsScale(float v)
    {
        float abs = Mathf.Abs(v);
        return abs < 0.0001f ? 1f : abs;
    }

    // Treat input as desired visual/world scale, then convert to local scale
    // under the current parent to keep appearance consistent across parent scaling.
    private Vector3 ToCurrentParentLocalScale(Vector3 desiredWorldScale)
    {
        Transform parent = transform.parent;
        if (parent == null)
        {
            return desiredWorldScale;
        }

        Vector3 parentLossy = parent.lossyScale;
        return new Vector3(
            desiredWorldScale.x / SafeAbsScale(parentLossy.x),
            desiredWorldScale.y / SafeAbsScale(parentLossy.y),
            desiredWorldScale.z / SafeAbsScale(parentLossy.z)
        );
    }

    private static Vector3 ToWorldScale(Vector3 localScale, Transform parent)
    {
        if (parent == null)
        {
            return localScale;
        }

        Vector3 parentLossy = parent.lossyScale;
        return new Vector3(
            localScale.x * SafeAbsScale(parentLossy.x),
            localScale.y * SafeAbsScale(parentLossy.y),
            localScale.z * SafeAbsScale(parentLossy.z)
        );
    }

    private int GetActiveTweenCount()
    {
        List<Tween> tweens = DOTween.TweensByTarget(transform, true);
        return tweens == null ? 0 : tweens.Count;
    }

    void Awake()
    {
        InitItem();
    }
 void LoadAllToArray()
    {
        var loaded = Resources.LoadAll<Sprite>("经典牌/经典牌");
        // 1) 如果 nameToIndex 为空：自动按名字排序生成索引
        if (nameToIndex.Count == 0)
        {
            System.Array.Sort(loaded, (a, b) => string.CompareOrdinal(a.name, b.name));
            nameToIndex.Clear();
            for (int i = 0; i < loaded.Length; i++)
                nameToIndex[loaded[i].name] = i;
        }
        // 2) 根据字典最大 index 建数组
        int maxIndex = -1;
        foreach (var kv in nameToIndex)
            if (kv.Value > maxIndex) maxIndex = kv.Value;
        tileSprites = new Sprite[maxIndex + 1];
        // 3) 把加载到的 sprite 放到对应 index
        foreach (var sp in loaded)
        {
            if (nameToIndex.TryGetValue(sp.name, out int idx))
                tileSprites[idx] = sp;
        }
    }
    public void InitItem()
    {
        rectTransform = transform.GetComponent<RectTransform>();
        if (icon == null)
        {
            icon = transform.GetComponentInChildren<Image>(true);
        }
        if(highlightObj==null){
            Debug.LogError("highlightObj is null");
        }
        highlightImage = highlightObj.GetComponent<Image>();
        UpdateContent();
        oriScale = transform.localScale;
        oriParent = transform.parent;
        oriSiblingIndex = transform.GetSiblingIndex();
        oriPos = transform.position;
        oriLocalPos = transform.localPosition;
    }

    void OnValidate()
    {
        if (icon == null)
        {
            icon = transform.GetComponentInChildren<Image>(true);
        }
        
        LoadAllToArray();
        UpdateContent();
    }

    public void SetPos(Vector3 pos)
    {
        transform.position = pos;
        oriPos = transform.position;
        oriLocalPos = transform.localPosition;
    }

    public void UpdateContent()
    {
        if (icon == null || tileSprites == null || tileSprites.Length == 0)
        {
            return;
        }

        if (spId >= 0 && spId < tileSprites.Length)
        {
            if (tileSprites[spId] != null)
            {
                icon.sprite = tileSprites[spId];
            }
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
    public void SetGray(bool isGray)
    {
        if (isGray)
        {
            icon.color = Color.gray;
        }
        else
        {
            icon.color = Color.white;
        }
    }

    public void SetSelected(bool isSelected){
        if(this.isSelected==isSelected){
            return;
        }
        if(!isSelected){
            DoBack();

            GameLogic.Instance.removeSelectedTile(this);
        }
        else{
            GameConfig.Instance?.OpRecord();
            GameConfig.Instance?.AddTargetStepCount();
            DoFloat();
            TileItem targetTile=GameLogic.Instance.getanother(this);
            GameLogic.Instance.addSelectedTile(this);
        }
        this.isSelected=isSelected;
        
    }
    public void DoDown(){

        GameServices.Audio.PlayEffect("点击");
        Vector3 originalScaleBeforeDown = transform.localScale;
        Vector3 downTargetScale = originalScaleBeforeDown * 0.9f;
        transform.SetParent(transform.parent.parent);
        transform.SetAsLastSibling();
        transform.DOScale(downTargetScale, 0.2f).SetEase(Ease.OutBack).OnComplete(() =>
        {
            Vector3 currentPos = transform.localPosition;
        });
    }
    public Tween DoMove(Vector3 target, int direction){
        GameServices.Effect.HideGuide();
        //direction=target.x>transform.position.x-1?-1:1;
        var clapTween = GameLogic.Instance.clapMoveTween;
        float clapOffset = GameLogic.Instance.GetResolvedClapOffset(this);
        // Use parent-local offset so clap distance remains visually consistent
        // even when the gameplay root is scaled for different aspect ratios.
        Transform motionSpace = transform.parent != null ? transform.parent : transform;
        float localClapOffset = clapOffset / SafeAbsScale(motionSpace.lossyScale.x);
        Vector3 targetLocal = motionSpace.InverseTransformPoint(target);
        Vector3 targetPos = motionSpace.TransformPoint(targetLocal + Vector3.right * localClapOffset * direction);
        Vector3 startPos = transform.position;
        // #region agent log
        DebugLog(
            "H3",
            "TileItem.cs:DoMove:offset-compute",
            "Computed clap offset in motion space",
            $"tile={name}, direction={direction}, clapOffset={clapOffset:F4}, motionSpace={motionSpace.name}, parentLossyX={motionSpace.lossyScale.x:F6}, localClapOffset={localClapOffset:F6}, startPos={startPos}, target={target}, targetPos={targetPos}, worldDeltaX={(targetPos.x-target.x):F6}"
        );
        // #endregion
        if(direction==1){transform.SetAsLastSibling();}
        transform.DOKill();

        Sequence sequence=DOTween.Sequence();
        float tileSelectedScale = GameLogic.Instance.GetResolvedTileSelectedScale();
        float resolvedArcHeight = clapTween.arcHeight;
        if (rectTransform != null)
        {
            float tileWorldWidth = rectTransform.rect.width * Mathf.Abs(rectTransform.lossyScale.x);
            if (tileWorldWidth > 0.0001f)
            {
                resolvedArcHeight = tileWorldWidth * Mathf.Max(0f, clapTween.arcHeightFactor);
            }
        }
        Vector3 oriWorldScale = ToWorldScale(oriScale, oriParent);
        Vector3 desiredWorldScale = oriWorldScale * tileSelectedScale;
        Vector3 targetLocalScale = ToCurrentParentLocalScale(desiredWorldScale);
        sequence.Append(transform.DOScale(targetLocalScale, clapTween.scaleUpDuration).SetEase(GameLogic.ResolveEase(clapTween.scaleUpEase)));
        //sequence.Append(transform.DOMove(targetPos, GameLogic.Instance.time2).SetEase(Ease.OutBack));
        sequence.Append(MoveArcOnX(transform, startPos, targetPos, clapTween.arcMoveDuration, resolvedArcHeight * direction).SetEase(GameLogic.ResolveEase(clapTween.arcMoveEase)));
        Sequence rotateSequence=DOTween.Sequence();
        rotateSequence.Append(transform.DORotate(new Vector3(0,0,clapTween.rotateInZ * direction), clapTween.rotateInDuration).SetEase(GameLogic.ResolveEase(clapTween.rotateInEase)));
        rotateSequence.Append(transform.DORotate(new Vector3(0,0,0), clapTween.rotateBackDuration).SetEase(GameLogic.ResolveEase(clapTween.rotateBackEase)));
        sequence.Join(rotateSequence);
        //sequence.Append(transform.DOMove(targetPos, GameLogic.Instance.time2/2));

        if(direction==1){
            sequence.AppendCallback(() => GameServices.Audio.PlayEffect("消除"));
            sequence.AppendCallback(() => GameServices.Effect.ShowBreakEffect(target, transform.parent));
        }
        sequence.Append(transform.DOScale(new Vector3(0,0,0), clapTween.shrinkDuration).SetEase(GameLogic.ResolveEase(clapTween.shrinkEase))); // 每个tile都会进来一次
      
        //sequence.Append(transform.DORotate(new Vector3(0,0,10*direction), GameLogic.Instance.time5));
        
        sequence.OnComplete(() =>
        {
            // 完成后要做的事
            GameLogic.Instance.removeSelectedTile(this);
        });
        return sequence;
    }
public Tween MoveArcOnX(Transform tr, Vector3 a, Vector3 b, float duration, float xArcHeight)
{
    tr.position = a;

    return DOTween.To(() => 0f, t =>
    {
        // 基础直线插值（a -> b）
        Vector3 p = Vector3.LerpUnclamped(a, b, t);

        // 只给 X 叠加一条弧线（0->峰值->0）
        float arc = Mathf.Sin(Mathf.PI * t) * xArcHeight;
        p.x += arc;

        tr.position = p;
    }, 1f, duration);
}
    public void DoBack()
    {
        var backTweenSettings = GameLogic.Instance.tileBackTween;
        if (floatTween != null)
        {
            floatTween.Kill();
            floatTween = null;
        }
        Vector3 worldScaleBeforeReset = transform.lossyScale;
        ResetParent(true);
        transform.localScale = ToCurrentParentLocalScale(worldScaleBeforeReset);
        // Kill所有动画，包括缩放动画
        transform.DOKill();

        transform.DOScale(oriScale, backTweenSettings.scaleBackDuration).SetEase(GameLogic.ResolveEase(backTweenSettings.scaleBackEase));
        if (highlightImage != null)
        {
            DOTween.ToAlpha(() => highlightImage.color, c => highlightImage.color = c, 0f, backTweenSettings.highlightFadeOutDuration);
        }
    }

    public void DoFloat()
    {
        var floatTweenSettings = GameLogic.Instance.tileFloatTween;
        float popScaleMultiplier = GameLogic.Instance.GetResolvedPopScaleMultiplier();
        float tileSelectedScale = GameLogic.Instance.GetResolvedTileSelectedScale();
        int activeTweensBefore = GetActiveTweenCount();
        Vector3 worldScaleBefore = transform.lossyScale;
        if (activeTweensBefore > 0)
        {
            transform.DOKill();
        }
        transform.SetParent(transform.parent.parent);
        transform.SetAsLastSibling();
        Vector3 desiredWorldScale = worldScaleBefore * popScaleMultiplier;
        Vector3 targetLocalScale = ToCurrentParentLocalScale(desiredWorldScale);
        // #region agent log
        DebugLog(
            "H4",
            "TileItem.cs:DoFloat:scale-compute",
            "Computed DoFloat scale under parent scaling",
            $"tile={name}, parent={(transform.parent != null ? transform.parent.name : "null")}, parentLossy={((transform.parent != null) ? transform.parent.lossyScale.ToString() : "null")}, oriScale={oriScale}, desiredWorldScale={desiredWorldScale}, targetLocalScale={targetLocalScale}, popMultiplier={popScaleMultiplier:F4}"
        );
        // #endregion
        transform.DOScale(targetLocalScale, floatTweenSettings.popDuration)
            .SetEase(GameLogic.ResolveEase(floatTweenSettings.popEase), amplitude: floatTweenSettings.popElasticAmplitude, period: floatTweenSettings.popElasticPeriod)
            .OnComplete(() =>
        {
            Vector3 currentPos = transform.localPosition;
            // 创建漂浮缩放循环动画
            floatTween = transform.DOScale(targetLocalScale*tileSelectedScale, floatTweenSettings.idleDuration)
                .SetLoops(-1, LoopType.Yoyo)
                .SetEase(GameLogic.ResolveEase(floatTweenSettings.idleEase));
            // 创建上下左右晃动循环动画
            
        });
        if (highlightImage != null)
        {
            DOTween.ToAlpha(() => highlightImage.color, c => highlightImage.color = c, 1f, 0.2f);
        }
    }


    public void OnPointerClick(PointerEventData eventData)
    {
        //DoClick();
    }


    public void SetOrder(int order)
    {
        if (oriOrder == int.MinValue)
        {
            oriOrder = order;
        }
    }

    void ResetParent(bool keepWorldTransform = false)
    {
        transform.SetParent(oriParent, keepWorldTransform);
        ReorderSiblingsByOriginalIndex(oriParent);
        transform.localPosition = oriLocalPos;
    }

    private static void ReorderSiblingsByOriginalIndex(Transform parent)
    {
        if (parent == null)
        {
            return;
        }

        List<TileItem> siblings = new List<TileItem>(parent.childCount);
        for (int i = 0; i < parent.childCount; i++)
        {
            TileItem sibling = parent.GetChild(i).GetComponent<TileItem>();
            if (sibling != null)
            {
                siblings.Add(sibling);
            }
        }

        siblings.Sort((a, b) => a.oriSiblingIndex.CompareTo(b.oriSiblingIndex));
        for (int i = 0; i < siblings.Count; i++)
        {
            siblings[i].transform.SetSiblingIndex(i);
        }
    }
}
