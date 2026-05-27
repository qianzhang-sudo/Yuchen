using UnityEngine;
using System.Collections;
using System.IO;
using System.Runtime.CompilerServices;

/// <summary>
/// 自适应缩放组件，支持按宽度或高度进行屏幕适配
/// </summary>
public class AdaptiveScaler : MonoBehaviour
{
    public enum ScaleMode { FitWidth, FitHeight }
    [Header("全局缩放目标（可选）")]
    public RectTransform root;

    [Header("设计分辨率")]

    [LunaPlaygroundField("designWidth（设计宽度）", 0, "适配模式")]
    public float designWidth = 1080f;
    [LunaPlaygroundField("designHeight（设计高度）", 0, "适配模式")]
    public float designHeight = 1920f;

    [Header("适配设置")]
    [LunaPlaygroundField("scaleMode（适配模式）", 0, "适配模式")]
    public ScaleMode scaleMode = ScaleMode.FitWidth;

    [Header("缩放限制")]

    [LunaPlaygroundField("minScale（最小缩放）", 0,"适配模式")]
    [Range(0f, 2f)] public float minScale = 0.5f;

[LunaPlaygroundField("maxScale（最大缩放）", 0, "适配模式")]
    [Range(0f, 10f)] public float maxScale = 10f;

    [Header("运行设置")]
    public bool autoScaleOnStart = true;
    public bool continuousUpdate = false;

    public RectTransform gamePanel;
    [LunaPlaygroundField("gamePanelPositionPortrait（竖屏面板位置）", 0, "竖屏UI位置")]
    public Vector2 gamePanelPositionPortrait    =new Vector2(60,0);
    [LunaPlaygroundField("gamePanelPositionLandscape（横屏面板位置）", 0, "横屏UI位置")]
    public Vector2 gamePanelPositionLandscape=new Vector2(150,0);
    [LunaPlaygroundField("gamePanelScalePortrait（竖屏面板缩放）", 0, "竖屏UI位置")]
    public float gamePanelScalePortrait=2f;
    [LunaPlaygroundField("gamePanelScaleLandscape（横屏面板缩放）", 0, "横屏UI位置")]
    public float gamePanelScaleLandscape=1f;

    public RectTransform logo;
    [LunaPlaygroundField("logoPositionPortrait（竖屏logo位置）", 0, "竖屏UI位置")]
    public Vector2 logoPositionPortrait = new Vector2(0,0);
    [LunaPlaygroundField("logoPositionLandscape（横屏logo位置）", 0, "横屏UI位置")]
    public Vector2 logoPositionLandscape = new Vector2(-1100,0);
    [LunaPlaygroundField("logoScalePortrait（竖屏logo缩放）", 0, "竖屏UI位置")]
    public float logoScalePortrait = 0f;
    [LunaPlaygroundField("logoScaleLandscape（横屏logo缩放）", 0, "横屏UI位置")]
    public float logoScaleLandscape = 3f;

    public RectTransform text;
    [LunaPlaygroundField("textPositionPortrait（竖屏文本位置）", 0, "竖屏UI位置")]
    public Vector2 textPositionPortrait=new Vector2(-90,750);
    [LunaPlaygroundField("textPositionLandscape（横屏文本位置）", 0, "横屏UI位置")]
    public Vector2 textPositionLandscape=new Vector2(-1100,600);
    [LunaPlaygroundField("textScalePortrait（竖屏文本缩放）", 0, "竖屏UI位置")]
    public float textScalePortrait=1f;
    [LunaPlaygroundField("textScaleLandscape（横屏文本缩放）", 0, "横屏UI位置")]
    public float textScaleLandscape=1.3f; 

    public RectTransform cta;
    [LunaPlaygroundField("ctaPositionPortrait（竖屏CTA位置）", 0, "竖屏UI位置")]
    public Vector2 ctaPositionPortrait=new Vector2(-90,-700);
    [LunaPlaygroundField("ctaPositionLandscape（横屏CTA位置）", 0, "横屏UI位置")]
    public Vector2 ctaPositionLandscape=new Vector2(-1100,-500);
    [LunaPlaygroundField("ctaScalePortrait（竖屏CTA缩放）", 0, "竖屏UI位置")]
    public float ctaScalePortrait=1f;
    [LunaPlaygroundField("ctaScaleLandscape（横屏CTA缩放）", 0, "横屏UI位置")]
    public float ctaScaleLandscape=1.5f;

    public RectTransform handobj;
    [LunaPlaygroundField("handobjPositionPortrait（竖屏手势位置）", 0, "竖屏UI位置")]
    public float handobjScalePortrait=5f;
    [LunaPlaygroundField("handobjScaleLandscape（横屏手势缩放）", 0, "横屏UI位置")]
    public float handobjScaleLandscape=4f;
    private Vector3 originalScale;
    private int lastScreenWidth;
    private int lastScreenHeight;
    private float currentScaleFactor = 1f;
    private Coroutine startupApplyCoroutine;
    private bool subscribedToWatcher;

    #region agent log
    private const string AgentLogPath = "/Users/yuchenhuang/unity_porjects/projects/majiang/.cursor/debug-092d71.log";
    private const string AgentSessionId = "092d71";

    private static void AgentNdjson(string hypothesisId, string location, string message, string dataJson)
    {
        try
        {
            long ts = System.DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            string line = "{\"sessionId\":\"" + AgentSessionId + "\",\"hypothesisId\":\"" + hypothesisId
                          + "\",\"location\":\"" + location + "\",\"message\":\"" + message
                          + "\",\"data\":" + dataJson + ",\"timestamp\":" + ts + "}\n";
            File.AppendAllText(AgentLogPath, line);
        }
        catch { /* debug ingest */ }
    }
    #endregion

    void Awake()
    {
        originalScale = GetScaleTarget().localScale;
        if (originalScale.x == 0 || originalScale.y == 0 || originalScale.z == 0)
            originalScale = Vector3.one;
    }

    private Transform GetScaleTarget()
    {
        return root != null ? root : transform;
    }
/*private List<RectTransform> subScaleTargets()
{
    return new List<RectTransform>(){logo, text, cta};
}*/
    void Start()
    {
        ApplyCurrentSettings();

        lastScreenWidth = Screen.width;
        lastScreenHeight = Screen.height;
        RestartStartupApplyCoroutine();
    }

    void OnEnable()
    {
        SubscribeOrientationWatcher();
    }

    void OnDisable()
    {
        UnsubscribeOrientationWatcher();
        StopStartupApplyCoroutine();
    }

    void Update()
    {
        if (continuousUpdate && (Screen.width != lastScreenWidth || Screen.height != lastScreenHeight))
        {
            #region agent log
            AgentNdjson("H5", "AdaptiveScaler.Update", "continuousUpdate resolution delta",
                "{\"frame\":" + Time.frameCount + ",\"prevW\":" + lastScreenWidth + ",\"prevH\":" + lastScreenHeight
                + ",\"sw\":" + Screen.width + ",\"sh\":" + Screen.height + "}");
            #endregion
            ApplyAdaptiveScale();
            lastScreenWidth = Screen.width;
            lastScreenHeight = Screen.height;
        }
    }

    void OnApplicationFocus(bool hasFocus)
    {
        if (hasFocus)
            StartCoroutine(DelayedResolutionCheck());
    }

    IEnumerator DelayedResolutionCheck()
    {
        yield return null;
        if (Screen.width != lastScreenWidth || Screen.height != lastScreenHeight)
        {
            ApplyCurrentSettings();
            lastScreenWidth = Screen.width;
            lastScreenHeight = Screen.height;
        }
    }

    private void ApplyCurrentSettings()
    {
        if (autoScaleOnStart)
            ApplyAdaptiveScale();
        else
            ApplyOrientationElementSettings();
    }

    private void RestartStartupApplyCoroutine()
    {
        StopStartupApplyCoroutine();
        startupApplyCoroutine = StartCoroutine(StartupApplyRoutine());
    }

    private void StopStartupApplyCoroutine()
    {
        if (startupApplyCoroutine != null)
        {
            StopCoroutine(startupApplyCoroutine);
            startupApplyCoroutine = null;
        }
    }

    private IEnumerator StartupApplyRoutine()
    {
        // 启动首几帧分辨率/方向或远端参数可能尚未稳定，重复应用可避免初始横屏错配。
        for (int i = 0; i < 5; i++)
        {
            yield return null;
            #region agent log
            AgentNdjson("H3", "AdaptiveScaler.StartupApplyRoutine", "startup apply tick",
                "{\"i\":" + i + ",\"frame\":" + Time.frameCount + ",\"sw\":" + Screen.width + ",\"sh\":" + Screen.height + "}");
            #endregion
            ApplyCurrentSettings();
            lastScreenWidth = Screen.width;
            lastScreenHeight = Screen.height;
        }
        startupApplyCoroutine = null;
    }

    private void SubscribeOrientationWatcher()
    {
        if (subscribedToWatcher || OrientationWatcher.Instance == null)
            return;

        OrientationWatcher.Instance.OnOrientationChanged += HandleOrientationChanged;
        OrientationWatcher.Instance.OnResolutionChanged += HandleResolutionChanged;
        subscribedToWatcher = true;
    }

    private void UnsubscribeOrientationWatcher()
    {
        if (!subscribedToWatcher || OrientationWatcher.Instance == null)
            return;

        OrientationWatcher.Instance.OnOrientationChanged -= HandleOrientationChanged;
        OrientationWatcher.Instance.OnResolutionChanged -= HandleResolutionChanged;
        subscribedToWatcher = false;
    }

    private void HandleOrientationChanged(AspectOrientation newOrientation, bool toPortrait, bool toLandscape)
    {
        #region agent log
        AgentNdjson("H4", "AdaptiveScaler.HandleOrientationChanged", "orientation event",
            "{\"new\":\"" + newOrientation + "\",\"toP\":" + (toPortrait ? 1 : 0) + ",\"toL\":" + (toLandscape ? 1 : 0)
            + ",\"sw\":" + Screen.width + ",\"sh\":" + Screen.height + ",\"frame\":" + Time.frameCount + "}");
        #endregion
        ApplyCurrentSettings();
    }

    private void HandleResolutionChanged(int width, int height)
    {
        #region agent log
        AgentNdjson("H4", "AdaptiveScaler.HandleResolutionChanged", "resolution event",
            "{\"w\":" + width + ",\"h\":" + height + ",\"frame\":" + Time.frameCount + "}");
        #endregion
        ApplyCurrentSettings();
        lastScreenWidth = width;
        lastScreenHeight = height;
    }

    private void ValidateScaleLimits()
    {
        if (minScale > 0 && maxScale > 0 && minScale > maxScale)
        {
            float temp = minScale;
            minScale = maxScale;
            maxScale = temp;
        }
    }

    private void OnValidate()
    {
        ValidateScaleLimits();

        // 在 PlayMode 调整 Inspector 参数时，立即重算缩放并更新布局。
        if (Application.isPlaying && isActiveAndEnabled)
            ApplyCurrentSettings();
    }
    private float adjustScaleFactor(){

        float currentAspectRatio = (float)Screen.width / Screen.height;
        float designAspectRatio = designWidth / designHeight;
        float scaleFactor = 1f;

        switch (scaleMode)
        {
            case ScaleMode.FitWidth:
                scaleFactor = currentAspectRatio / designAspectRatio;
                
                break;

            case ScaleMode.FitHeight:
                scaleFactor = designAspectRatio / currentAspectRatio;
                break;
        }

        if(currentAspectRatio<designAspectRatio&&currentAspectRatio>(1/designAspectRatio))
                {
                    //scaleFactor= scaleFactor*scaleFactor;
                }
                Debug.Log("currentAspectRatio: " + currentAspectRatio);
                Debug.Log("scaleFactor: " + scaleFactor);
                return scaleFactor;
    }

    public void ApplyAdaptiveScale([CallerMemberName] string caller = null)
    {
        float currentAspectRatio = (float)Screen.width / Screen.height;
        float designAspectRatio = designWidth / designHeight;
        float scaleFactor = 1f;

        switch (scaleMode)
        {
            case ScaleMode.FitWidth:
                scaleFactor = currentAspectRatio / designAspectRatio;
                
                break;

            case ScaleMode.FitHeight:
                scaleFactor = designAspectRatio / currentAspectRatio;
                break;
        }
        float rawScaleFactor = scaleFactor;

        // 应用缩放限制
        if (minScale > 0 && scaleFactor < minScale)
            scaleFactor = minScale;
        if (maxScale > 0 && scaleFactor > maxScale)
            scaleFactor = maxScale;

        currentScaleFactor = scaleFactor;
        GetScaleTarget().localScale = originalScale * currentScaleFactor;
        //subScaleTargets().ForEach(target => target.localScale = Vector3.one * currentScaleFactor);
        #region agent log
        string c = caller ?? "";
        AgentNdjson("H1", "AdaptiveScaler.ApplyAdaptiveScale", "scale computed",
            "{\"caller\":\"" + c + "\",\"frame\":" + Time.frameCount + ",\"sw\":" + Screen.width + ",\"sh\":" + Screen.height
            + ",\"car\":" + currentAspectRatio.ToString("G9", System.Globalization.CultureInfo.InvariantCulture)
            + ",\"dar\":" + designAspectRatio.ToString("G9", System.Globalization.CultureInfo.InvariantCulture)
            + ",\"mode\":\"" + scaleMode + "\",\"rawSF\":" + rawScaleFactor.ToString("G9", System.Globalization.CultureInfo.InvariantCulture)
            + ",\"finalSF\":" + currentScaleFactor.ToString("G9", System.Globalization.CultureInfo.InvariantCulture)
            + ",\"minS\":" + minScale.ToString("G9", System.Globalization.CultureInfo.InvariantCulture)
            + ",\"maxS\":" + maxScale.ToString("G9", System.Globalization.CultureInfo.InvariantCulture) + "}");
        #endregion
        ApplyOrientationElementSettings();
    }

    private void ApplyOrientationElementSettings()
    {
        bool portrait = Screen.height >= Screen.width;
        if (gamePanel != null)
        {
            gamePanel.anchoredPosition = portrait ? gamePanelPositionPortrait : gamePanelPositionLandscape;
            gamePanel.localScale = Vector3.one * (portrait ? gamePanelScalePortrait : gamePanelScaleLandscape);
        }

        if (logo != null)
        {
            logo.anchoredPosition = portrait ? logoPositionPortrait  : logoPositionLandscape;
            logo.localPosition= portrait ? logo.localPosition : new Vector3(logoPositionLandscape.x/adjustScaleFactor(),logoPositionLandscape.y,0);
            logo.localScale = Vector3.one * (portrait ? logoScalePortrait : logoScaleLandscape/ adjustScaleFactor()) ;
        }

        if (text != null)
        {
            text.anchoredPosition = portrait ? textPositionPortrait : textPositionLandscape;
            text.localPosition= portrait ? text.localPosition : new Vector3(textPositionLandscape.x/adjustScaleFactor(),textPositionLandscape.y,0);
            text.localScale = Vector3.one * (portrait ? textScalePortrait : textScaleLandscape/ adjustScaleFactor());
        }

        if (cta != null)
        {
            cta.anchoredPosition = portrait ? ctaPositionPortrait : ctaPositionLandscape;
            cta.localPosition= portrait ? cta.localPosition : new Vector3(ctaPositionLandscape.x/adjustScaleFactor(),ctaPositionLandscape.y,0);
            cta.localScale = Vector3.one * (portrait ? ctaScalePortrait : ctaScaleLandscape/ adjustScaleFactor());
            cta.SendMessage("RefreshBreathingBaseScale", SendMessageOptions.DontRequireReceiver);
        }

        if (handobj != null)
        {
            handobj.localScale = Vector3.one * (portrait ? handobjScalePortrait : handobjScaleLandscape);
        }
    }

    public void ResetScale()
    {
        GetScaleTarget().localScale = originalScale;
        currentScaleFactor = 1f;
    }

    public float GetCurrentScaleFactor() => currentScaleFactor;

    public void SetDesignResolution(float width, float height)
    {
        designWidth = width;
        designHeight = height;
        ApplyAdaptiveScale();
    }

    public void SetScaleMode(ScaleMode mode)
    {
        scaleMode = mode;
        ApplyAdaptiveScale();
    }

    public void SetScaleLimits(float min, float max)
    {
        minScale = min;
        maxScale = max;
        ValidateScaleLimits();
        ApplyAdaptiveScale();
    }

    public bool IsScaled() => !Mathf.Approximately(currentScaleFactor, 1f);

    public Vector2 GetEffectiveResolution() => new Vector2(Screen.width / currentScaleFactor, Screen.height / currentScaleFactor);
}