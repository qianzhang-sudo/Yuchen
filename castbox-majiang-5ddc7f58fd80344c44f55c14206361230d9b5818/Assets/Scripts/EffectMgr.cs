using System.Collections;
using System.Collections.Generic;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;

public class EffectMgr : MonoSingleton<EffectMgr>
{
    public GameObject flowerObj;
    public GameObject guideObj;
    public RectTransform     secondTarget;
    private IPoolService poolService;
    private ITimerService timerService;

    [LunaPlaygroundField("flowerEffectScalePortrait（竖屏花瓣特效缩放）", 0, "竖屏UI位置")]
    public float flowerEffectScalePortrait = 1f;
    [LunaPlaygroundField("flowerEffectScaleLandscape（横屏花瓣特效缩放）", 0, "横屏UI位置")]
    public float flowerEffectScaleLandscape = 0.3f;
    [LunaPlaygroundField("guideObjPositionOffset（指引对象位置偏移）", 0, "指引动画参数")]
    public Vector2 guideObjPositionOffset=new Vector2(0,0);
    private const string FlowerPoolKey = "EffectMgr_FlowerEffect";
    private const string StartupFrameFolder = "combo消除";
    private const float StartupPreviewDuration = 0.8f;
    private GameObject runtimeFlowerPrefab;
    private Image startupPreviewImage;
    private Sprite[] cachedStartupFrames;
    private Coroutine previewCoroutine;
    private Sequence handSequence;

    protected override void Awake()
    {
        base.Awake();
        poolService = GameServices.Pool;
        timerService = GameServices.Timer;
    }


    void Start()
    {
        if(guideObj!=null){
            guideObj.transform.localPosition=guideObjPositionOffset;
        }
        HideGuide();
    }

    public void PlayFlowerEffect(Vector3 worldPos, Transform parent = null)
    {
        Sprite[] frames = GetStartupFrames();
        Image previewImage = EnsureStartupPreviewImage();
        if (frames == null || frames.Length == 0 || previewImage == null)
        {
            return;
        }

        RectTransform canvasRect = previewImage.transform.parent as RectTransform;
        Vector2 screenPos = RectTransformUtility.WorldToScreenPoint(null, worldPos);
        Vector2 localPos = Vector2.zero;
        if (canvasRect != null)
        {
            RectTransformUtility.ScreenPointToLocalPointInRectangle(canvasRect, screenPos, null, out localPos);
        }

        var rect = previewImage.rectTransform;
        float flowerScale = GetResolvedFlowerEffectScale();
        rect.localScale = Vector3.one * flowerScale;
        rect.anchoredPosition = localPos;
        previewImage.transform.SetAsLastSibling();
        previewImage.gameObject.SetActive(true);

        if (previewCoroutine != null)
        {
            StopCoroutine(previewCoroutine);
        }
        previewCoroutine = StartCoroutine(PlayStartupFramesOnUi(previewImage, frames, GameLogic.Instance.flowerTime));
    }

    private float GetResolvedFlowerEffectScale()
    {
        bool portrait = GameLogic.Instance != null
            ? GameLogic.Instance.IsPortraitOrientation()
            : Screen.height >= Screen.width;
        return portrait ? flowerEffectScalePortrait : flowerEffectScaleLandscape;
    }

    private GameObject ResolveFlowerPrefab()
    {
        if (flowerObj != null && flowerObj.GetComponentInChildren<SpriteRenderer>(true) != null)
        {
            return flowerObj;
        }

        if (runtimeFlowerPrefab != null)
        {
            return runtimeFlowerPrefab;
        }

        var selfAnimator = GetComponent<Animator>();
        if (selfAnimator == null || selfAnimator.runtimeAnimatorController == null)
        {
            return null;
        }

        runtimeFlowerPrefab = new GameObject("RuntimeFlowerEffectPrefab");
        runtimeFlowerPrefab.SetActive(false);
        var spriteRenderer = runtimeFlowerPrefab.AddComponent<SpriteRenderer>();
        spriteRenderer.sortingLayerID = 0;
        spriteRenderer.sortingOrder = short.MaxValue;
        var runtimeAnimator = runtimeFlowerPrefab.AddComponent<Animator>();
        runtimeAnimator.runtimeAnimatorController = selfAnimator.runtimeAnimatorController;

        return runtimeFlowerPrefab;
    }

    public void ShowGuideEffect()
    {
        if(guideObj==null) return;
        guideObj.SetActive(true);
    }

    public void HideGuide()
    {
        if(guideObj==null) return;

        if (handSequence != null)
        {
            handSequence.Kill();
            handSequence = null;
        }

        var guideImage = guideObj.GetComponent<Image>();
        if (guideImage != null)
        {
            var color = guideImage.color;
            color.a = 0f;
            guideImage.color = color;
        }
        guideObj.SetActive(false);
    }

    private void PlayStartupFrameSequencePreview()
    {
        Sprite[] startupFrames = GetStartupFrames();
        if (startupFrames == null || startupFrames.Length == 0)
        {
            return;
        }

        System.Array.Sort(startupFrames, (a, b) => string.CompareOrdinal(a.name, b.name));
        Image previewImage = EnsureStartupPreviewImage();
        if (previewImage == null)
        {
            return;
        }

        previewImage.transform.SetAsLastSibling();
        previewImage.gameObject.SetActive(true);
        var previewRect = previewImage.rectTransform;
        previewRect.localScale = Vector3.one * GetResolvedFlowerEffectScale();
        if (previewCoroutine != null)
        {
            StopCoroutine(previewCoroutine);
        }
        previewCoroutine = StartCoroutine(PlayStartupFramesOnUi(previewImage, startupFrames, StartupPreviewDuration));
    }

    private Sprite[] GetStartupFrames()
    {
        if (cachedStartupFrames != null && cachedStartupFrames.Length > 0)
        {
            return cachedStartupFrames;
        }

        cachedStartupFrames = Resources.LoadAll<Sprite>(StartupFrameFolder);
        if (cachedStartupFrames == null || cachedStartupFrames.Length == 0)
        {
            return cachedStartupFrames;
        }

        System.Array.Sort(cachedStartupFrames, (a, b) => string.CompareOrdinal(a.name, b.name));
        return cachedStartupFrames;
    }

    private Image EnsureStartupPreviewImage()
    {
        if (startupPreviewImage != null)
        {
            return startupPreviewImage;
        }

        Canvas canvas = FindObjectOfType<Canvas>();
        if (canvas == null)
        {
            return null;
        }

        var previewObj = new GameObject("StartupFramePreview", typeof(RectTransform), typeof(CanvasRenderer), typeof(Image));
        previewObj.transform.SetParent(canvas.transform, false);
        previewObj.transform.SetAsLastSibling();

        RectTransform rect = previewObj.GetComponent<RectTransform>();
        rect.anchorMin = new Vector2(0.5f, 0.5f);
        rect.anchorMax = new Vector2(0.5f, 0.5f);
        rect.pivot = new Vector2(0.5f, 0.5f);
        rect.anchoredPosition = Vector2.zero;
        rect.sizeDelta = new Vector2(512f, 512f);

        startupPreviewImage = previewObj.GetComponent<Image>();
        startupPreviewImage.preserveAspect = true;
        previewObj.SetActive(false);
        return startupPreviewImage;
    }
    private Stack<TileItem> tileStack=new Stack<TileItem>();
    private TileItem findTilewithId(int id,int layer,TileItem notThistileItem)
    {
        if (GameLogic.Instance == null || GameLogic.Instance.tiles == null)
        {
            return null;
        }

        foreach (var tileObj in GameLogic.Instance.tiles)
        {
            if (tileObj == null)
            {
                continue;
            }

            TileItem tileItem = tileObj.GetComponent<TileItem>();
            if (tileItem == null)
            {
                continue;
            }

            if (tileItem == notThistileItem)
            {
                continue;
            }

            if (tileItem.layer == layer && tileItem.spId == id)
            {
                return tileItem;
            }
        }

        return null;
    }

    public void HandAnimation(float fadeInDuration, float waitDuration, float scale, float scaleDuration, TileItem targetTile){
        //hasCompleted
        //hasPlayed
        if(guideObj==null) 
        {
            Debug.LogError("Guide object is not found");
            return;
        }
        guideObj.SetActive(true);
        RectTransform target = guideObj.transform as RectTransform;
        if (target == null)
        {
            return;
        }

        if (targetTile == null || targetTile.rectTransform == null)
        {
            return;
        }

        target.SetAsLastSibling();
        Image image=target.GetComponent<Image>();
        if (image == null)
        {
            return;
        }

        // Ensure the guide stays hidden until fade-in starts.
        var hiddenColor = image.color;
        hiddenColor.a = 0f;
        image.color = hiddenColor;

        if (handSequence != null)
        {
            handSequence.Kill();
        }
        Vector3 followOffset = new Vector3(guideObjPositionOffset.x, guideObjPositionOffset.y, 0f);
        target.position = targetTile.rectTransform.position + followOffset;
        handSequence=DOTween.Sequence();
        handSequence.OnUpdate(() =>
        {
            if (targetTile != null && targetTile.rectTransform != null)
            {
                target.position = targetTile.rectTransform.position + followOffset;
            }
        });
        handSequence.AppendInterval(waitDuration);
        handSequence.Append(
            DOTween.ToAlpha(() => image.color, c => image.color = c, 1f, fadeInDuration)
                .SetEase(Ease.OutBack)
        );
        handSequence.Append(target.DOScale(target.localScale*scale,scaleDuration).SetLoops(-1,LoopType.Yoyo));
    }
    private IEnumerator PlayStartupFramesOnUi(Image targetImage, Sprite[] frames, float totalDuration)
{
    if (frames == null || frames.Length == 0 || targetImage == null)
        yield break;

    // 防止除零或负值
    totalDuration = Mathf.Max(0.01f, totalDuration);

    // 每帧时长 = 总时长 / 帧数
    float frameDelay = totalDuration / frames.Length;

    for (int i = 0; i < frames.Length; i++)
    {
        targetImage.sprite = frames[i];
        yield return new WaitForSeconds(frameDelay);
        // 如果不想受 timescale 影响，改 WaitForSecondsRealtime(frameDelay)
    }

    targetImage.gameObject.SetActive(false);
    previewCoroutine = null;
}
}
