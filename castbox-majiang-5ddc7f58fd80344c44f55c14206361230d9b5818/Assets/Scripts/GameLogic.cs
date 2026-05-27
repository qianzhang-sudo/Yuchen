
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System;
using System.Text;
using DG.Tweening;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.Networking;

public class GameLogic : MonoSingleton<GameLogic>
{
    public static Ease ResolveEase(int easeValue)
    {
        return Enum.IsDefined(typeof(Ease), easeValue) ? (Ease)easeValue : Ease.Linear;
    }

    private const string DebugLogPath = "/Users/yuchenhuang/unity_porjects/projects/majiang/.cursor/debug-9faeb8.log";
    private const string DebugSessionId = "9faeb8";
    private const string DebugRunId = "playworks-compare";
    private const string AgentDebugLogPath = "/Users/yuchenhuang/unity_porjects/projects/majiang/.cursor/debug-7edd10.log";
    private const string AgentDebugSessionId = "7edd10";
    private const string AgentDebugRunId = "landscape-scale-check";

    [Serializable]
    public class ClapMoveTweenSettings
    {
        [Header("Scale Up")]
        [LunaPlaygroundField("拍合 scaleUpDuration（放大时长）", 0, "拍合动画参数")]
        public float scaleUpDuration = 0.2f;
        [LunaPlaygroundField("拍合 scaleUpEase（DOTween.Ease 整数值）", 0, "拍合动画参数")]
        public int scaleUpEase = (int)Ease.OutBack;

        [Header("Arc Move")]
        [LunaPlaygroundField("拍合 arcMoveDuration（弧线移动时长）", 0, "拍合动画参数")]
        public float arcMoveDuration = 0.3f;
        [LunaPlaygroundField("拍合 arcHeight（弧线高度）", 0, "拍合动画参数")]
        public float arcHeight = 100f;
        [LunaPlaygroundField("拍合 arcHeightFactor（弧线高度=牌宽x系数）", 0, "拍合动画参数")]
        public float arcHeightFactor = 1f;
        [LunaPlaygroundField("拍合 arcMoveEase（DOTween.Ease 整数值）", 0, "拍合动画参数")]
        public int arcMoveEase = (int)Ease.InQuad;

        [Header("Rotate")]
        [LunaPlaygroundField("拍合 rotateInDuration（旋转进入时长）", 0, "拍合动画参数")]
        public float rotateInDuration = 0.3f;
        [LunaPlaygroundField("拍合 rotateInZ（旋转 Z）", 0, "拍合动画参数")]
        public float rotateInZ = -30f;
        [LunaPlaygroundField("拍合 rotateInEase（DOTween.Ease 整数值）", 0, "拍合动画参数")]
        public int rotateInEase = (int)Ease.OutQuad;
        [LunaPlaygroundField("拍合 rotateBackDuration（回转时长）", 0, "拍合动画参数")]
        public float rotateBackDuration = 0.2f;
        [LunaPlaygroundField("拍合 rotateBackEase（DOTween.Ease 整数值）", 0, "拍合动画参数")]
        public int rotateBackEase = (int)Ease.OutBack;

        [Header("Shrink")]
        [LunaPlaygroundField("拍合 shrinkDuration（缩小时长）", 0, "拍合动画参数")]
        public float shrinkDuration = 0.2f;
        [LunaPlaygroundField("拍合 shrinkEase（DOTween.Ease 整数值）", 0, "拍合动画参数")]
        public int shrinkEase = (int)Ease.InOutQuad;
    }

    [Serializable]
    public class TileFloatTweenSettings
    {
        [Header("Pop In")]
        public float popScaleMultiplier = 1.2f;
        public float popDuration = 0.55f;
        [LunaPlaygroundField("漂浮 popEase（DOTween.Ease 整数值）", 0, "漂浮动画参数")]
        public int popEase = (int)Ease.OutElastic;
        public float popElasticAmplitude = 1.9f;
        public float popElasticPeriod = 0.22f;

        [Header("Idle Loop")]
        public float idleDuration = 0.8f;
        [LunaPlaygroundField("漂浮 idleEase（DOTween.Ease 整数值）", 0, "漂浮动画参数")]
        public int idleEase = (int)Ease.InOutSine;
    }

    [Serializable]
    public class TileBackTweenSettings
    {
        [Header("Scale Back")]
        public float scaleBackDuration = 0.2f;
        [LunaPlaygroundField("回弹 scaleBackEase（DOTween.Ease 整数值）", 0, "回弹动画参数")]
        public int scaleBackEase = (int)Ease.OutBack;

        [Header("Highlight Fade Out")]
        public float highlightFadeOutDuration = 0.3f;
    }

    [System.Serializable]
    private class RuntimeConfigData
    {
        public int columnOffset;
        public int rowOffset;
        public int layerCount;
        public int rowCount;
        public int columnCount;
        public float tileScale;
        public float layerOffsetX;
        public float layerMoveX;
        public float scaleTime;
        public float moveTime;
        public float waitTime;
        public float smallerFactor;
        public float smallerFactor2;
        public float moveAndScaleTime;
        public float minTargetScale;
        public float tileSelectedScale;
        public float time1;
        public float time2;
        public float time3;
        public float time4;
        public float time5;
        public float time6;
        public float flowerTime;
        public float grayScale;
        public float grayWaitTime;
    }
    public bool hasCompleted=false;

    [LunaPlaygroundField("handScale", 0, "指引动画参数")]
    public float handScale=0.9f;
    [LunaPlaygroundField("handFadeInDuration（手引导淡入时长）", 0, "指引动画参数")]
    public float handFadeInDuration=0f;
    [LunaPlaygroundField("handWaitDuration（手引导等待时长）", 0, "指引动画参数")]
    public float handWaitDuration=0f;
    [LunaPlaygroundField("handScaleDuration（手引导缩放时长）", 0, "指引动画参数")]
    public float handScaleDuration=0.4f;
    [LunaPlaygroundField("handTargetRow（手引导目标行）", 0, "指引动画参数")]
    public int handTargetRow=1;
    [LunaPlaygroundField("handTargetColumn（手引导目标列）", 0, "指引动画参数")]
    public int handTargetColumn=1;
    [LunaPlaygroundField("handTargetLayer（手引导目标层，-1=当前层）", 0, "指引动画参数")]
    public int handTargetLayer=-1;
    List<TileItem> tileItems=new List<TileItem>();
    [LunaPlaygroundField("columnOffset（列间距）", 0, "游戏参数")]
    public int columnOffset=50;
    [LunaPlaygroundField("rowOffset（行间距）", 0, "游戏参数")]
    public int rowOffset=50;
    [LunaPlaygroundField("layerCount（层数）", 0, "游戏参数")]
    public int layerCount=20;
    [LunaPlaygroundField("rowCount（行数）", 0, "游戏参数")]
    public int rowCount=6;
    [LunaPlaygroundField("columnCount（列数）", 0, "游戏参数")]
    public int columnCount=4;
    [LunaPlaygroundField("tileScale（方块缩放）", 0, "游戏参数")]
    public float tileScale=2f;
    [LunaPlaygroundField("layerOffsetX（层初始偏移）", 0, "游戏参数")]
    public float layerOffsetX=10f;
    [LunaPlaygroundField("layerMoveX（层移动速度）", 0, "游戏参数")]
    public float layerMoveX=5f;
    [LunaPlaygroundField("scaleTime（方块入场缩放时长）", 0, "游戏参数")]
    public float scaleTime=0.25f;
    [LunaPlaygroundField("moveTime（层移动时长）", 0, "游戏参数")]
    public float moveTime=0.3f;
    [LunaPlaygroundField("waitTime（层生成间隔）", 0, "游戏参数")]
    public float waitTime=0.1f;
    [LunaPlaygroundField("gamePanelScale（游戏面板缩放）", 0, "游戏参数")]
    public float gamePanelScale=0.1f;
    [LunaPlaygroundField("ctaPosition（CTA位置）", 0, "游戏参数")]
    public Vector2 ctaPosition=new Vector2(0,0);
    [LunaPlaygroundField("smallerFactor（层缩放系数）", 0, "游戏参数")]
    public float smallerFactor=0.8f;
    [LunaPlaygroundField("smallerFactor2（层缩放系数2）", 0, "游戏参数")]
    public float smallerFactor2=0.7f;
    [LunaPlaygroundField("panelBreathingEnabled（面板呼吸开关）", 0, "UI动画参数")]
    public bool panelBreathingEnabled=true;
    [LunaPlaygroundField("panelBreathingScale（面板呼吸缩放倍数）", 0, "UI动画参数")]
    public float panelBreathingScale=1.05f;
    [LunaPlaygroundField("panelBreathingDuration（面板呼吸时长）", 0, "UI动画参数")]
    public float panelBreathingDuration=1.2f;
    public float moveAndScaleTime=0.3f;
    public float minTargetScale=2f;
    public bool playShuffleAnimaition=false;
    public int currentLayer=-1;
    [LunaPlaygroundField("clapOffsetFactor（拍合位移=牌宽x系数）", 0, "拍合动画参数")]
    public float clapOffsetFactor=0.8f;
    public float tileSelectedScale=1.25f;
    [LunaPlaygroundField("tileSelectedScalePortrait（竖屏选中缩放）", 0, "竖屏UI位置")]
    public float tileSelectedScalePortrait=1.1f;
    [LunaPlaygroundField("tileSelectedScaleLandscape（横屏选中缩放）", 0, "横屏UI位置")]
    public float tileSelectedScaleLandscape=1.1f;
    public float flowerTime=0.6f;
    public float grayScale=0.85f;
    public float grayWaitTime=0.2f;
    [Header("Clap Tween (TileItem.DoMove)")]
    public ClapMoveTweenSettings clapMoveTween = new ClapMoveTweenSettings();
    [Header("Float Tween (TileItem.DoFloat)")]
    public TileFloatTweenSettings tileFloatTween = new TileFloatTweenSettings();
    [LunaPlaygroundField("popScaleMultiplierPortrait（竖屏点击放大倍数）", 0, "竖屏UI位置")]
    public float popScaleMultiplierPortrait = 1.2f;
    [LunaPlaygroundField("popScaleMultiplierLandscape（横屏点击放大倍数）", 0, "横屏UI位置")]
    public float popScaleMultiplierLandscape = 1.2f;
    [Header("Back Tween (TileItem.DoBack)")]
    public TileBackTweenSettings tileBackTween = new TileBackTweenSettings();
    public float time1;
    public float time2;
    public float time3;
    public float time4;
    public float time5;
    public float time6;
    public List<GameObject> layers=new List<GameObject>();
    public List<GameObject> tiles=new List<GameObject>();
    public GameObject tilePrefab;
    public bool isClapping=false;
    private Dictionary<int, List<TileItem>> layerDict = new Dictionary<int, List<TileItem>>();
    private Dictionary<int, TileItem[,]> layerGridDict = new Dictionary<int, TileItem[,]>();
    private Dictionary<TileItem, List<TileItem>> blockDict = new Dictionary<TileItem, List<TileItem>>();
    [HideInInspector]
    private int selectedId = -1;
    private List<TileItem> selectedTiles=new List<TileItem>();
    public const int MatchCount = 2;
    const int MaxSlotCount = 6;
    private const string RuntimeConfigFileName = "gamelogic_runtime_config.json";
    private bool isRebuildingInEditor = false;
    private Coroutine runCoroutine;
    private int matchedCount=0;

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

    [Serializable]
    private class AgentDebugPayload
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

    private void AgentDebugLog(string hypothesisId, string location, string message, string data)
    {
        // #region agent log
        var payload = new AgentDebugPayload
        {
            sessionId = AgentDebugSessionId,
            runId = AgentDebugRunId,
            hypothesisId = hypothesisId,
            location = location,
            message = message,
            data = data,
            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        };
        try
        {
            string json = JsonUtility.ToJson(payload);
            File.AppendAllText(AgentDebugLogPath, json + Environment.NewLine);
        }
        catch { }
        // #endregion
    }

    public TileItem getanother(TileItem current)
{
    //sideeffect : targetTile will be set to the another tile with the same spId
    if (current == null)
    {
        return null;
    }

    int layer = current.layer;
    int id = current.spId;

    if (!layerDict.TryGetValue(layer, out var list) || list == null)
    {
        return null;
    }

    foreach (var item in list)
    {
        if (item == null) continue;
        if (ReferenceEquals(item, current)) continue;

        if (item.spId == id)
        {
            targetTile=item;
            if(!hasCompleted){
                EffectMgr.Instance.HandAnimation(handFadeInDuration, handWaitDuration, handScale, handScaleDuration, targetTile);
            }
            return item;
        }
    }
    return null;
}
    private bool hasPlayed=false;

    private bool isSpawning=true;
    public bool getIsSpawning(){
        return isSpawning;
    }
    public (TileItem target, TileItem pair) GetTilePairByRowColumn(int layer, int row, int column)
{
    // 1) 先从 layerGridDict 直接拿目标
    if (!layerGridDict.TryGetValue(layer, out var grid) || grid == null)
    {
        return (null, null);
    }

    if (row < 0 || row >= rowCount || column < 0 || column >= columnCount)
    {
        return (null, null);
    }

    TileItem target = grid[row, column];
    if (target == null)
    {
        return (null, null);
    }

    // 2) 在同层里找同 spId 的另一个 tile
    TileItem pair = null;
    if (layerDict.TryGetValue(layer, out var list) && list != null)
    {
        foreach (var t in list)
        {
            if (t == null) continue;
            if (ReferenceEquals(t, target)) continue;
            if (t.spId == target.spId)
            {
                pair = t;
                break;
            }
        }
    }

    return (target, pair);
}
    private TileItem targetTile=null;
    void Update()
    {
        bool canPlayHandGuide = !isSpawning && !hasPlayed;
        if (!canPlayHandGuide)
        {
            return;
        }

        int resolvedLayer = handTargetLayer >= 0 ? handTargetLayer : currentLayer;
        if (resolvedLayer < 0 && layers != null && layers.Count > 0)
        {
            resolvedLayer = layers.Count - 1;
        }
        targetTile = GetLayerTileByRowColumn(resolvedLayer, handTargetRow, handTargetColumn);
        if (targetTile == null)
        {
            return;
        }
        EffectMgr.Instance.HandAnimation(handFadeInDuration, handWaitDuration, handScale, handScaleDuration, targetTile);
        hasPlayed=true;
    }
    public List<RectTransform> getLayerTiles(int layer){
        return layerDict[layer].Select(tile=>tile.rectTransform).ToList();
    }

    public TileItem GetLayerTileByRowColumn(int layer, int row, int column)
    {
        if (!layerGridDict.TryGetValue(layer, out var grid))
        {
            return null;
        }

        if (row < 0 || row >= rowCount || column < 0 || column >= columnCount)
        {
            return null;
        }

        return grid[row, column];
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

    public void addSelectedTile(TileItem tile){
        if(selectedTiles.Count>0){
            if(selectedTiles[0].spId!=tile.spId){
                selectedTiles[0].SetSelected(false);
            }
        }
        selectedTiles.Add(tile);

        CheckMatch();
    }
    private void CheckMatch(){
        if(selectedTiles.Count==MatchCount){
            if(selectedTiles.All(tile=>tile.spId==selectedTiles[0].spId)){
                GameConfig.Instance?.AddTargetCompleteCount();
                matchedCount+=2;
                hasCompleted=true;
                Vector3 firstPosition=selectedTiles[0].transform.position;
                Vector3 secondPosition=selectedTiles[1].transform.position;
                Vector3 target=(firstPosition+secondPosition)/2;
                isClapping=true;
                Sequence sequence=DOTween.Sequence();
                sequence.Append(selectedTiles[0].DoMove(target,firstPosition.x>secondPosition.x?1:-1));
                sequence.Join(selectedTiles[1].DoMove(target,firstPosition.x>secondPosition.x?-1:1));
                sequence.OnComplete(()=>{
                    if(matchedCount==rowCount*columnCount){
                        matchedCount=0;
                        currentLayer--;
                        moveleft();
                    }
                    isClapping=false;
                });
                selectedTiles.Clear();
            }
        }
    }
    public void removeSelectedTile(TileItem tile){
        selectedTiles.Remove(tile);
    }
    void Start()
    {
        LoadRuntimeConfig();
        // #region agent log
        DebugLog(
            "H1",
            "GameLogic.cs:Start:runtime-config",
            "GameLogic runtime parameters after config load",
            $"screen={Screen.width}x{Screen.height}, tileScale={tileScale:F4}, clapOffset={GetResolvedClapOffset():F4}, popScaleMultiplier={GetResolvedPopScaleMultiplier():F4}, tileSelectedScale={GetResolvedTileSelectedScale():F4}, rowOffset={rowOffset}, columnOffset={columnOffset}, layerOffsetX={layerOffsetX:F4}, layerMoveX={layerMoveX:F4}"
        );
        // #endregion
        EnsureLayerDataReady();
        WarmupTilePool();
        InitSlotData();
        RestartRunCoroutine();
        GameConfig.Instance?.PlayBGM();
        this.transform.localScale=new Vector3(gamePanelScale,gamePanelScale,1f);
        // #region agent log
        AgentDebugLog(
            "H3",
            "GameLogic.cs:Start:before-disable-adaptivescaler",
            "GameLogic applied base panel scale",
            $"gamePanelScale={gamePanelScale},transformScale={transform.localScale},screen={Screen.width}x{Screen.height}"
        );
        // #endregion
        var adaptiveScaler = GetComponent<AdaptiveScaler>();
        // #region agent log
        AgentDebugLog(
            "H2",
            "GameLogic.cs:Start:adaptive-scaler-state",
            "AdaptiveScaler state before potential disable",
            $"hasAdaptiveScaler={adaptiveScaler!=null},enabled={(adaptiveScaler!=null?adaptiveScaler.enabled:false)}"
        );
        // #endregion
        // #region agent log
        AgentDebugLog(
            "H2",
            "GameLogic.cs:Start:adaptive-scaler-keep-enabled",
            "AdaptiveScaler remains enabled by design",
            $"hasAdaptiveScaler={adaptiveScaler!=null},enabled={(adaptiveScaler!=null?adaptiveScaler.enabled:false)}"
        );
        // #endregion
    }

    public float GetResolvedClapOffset(TileItem tileItem = null)
    {
        float fallbackOffset = 0f;
        float widthFactor = clapOffsetFactor;

        if (tileItem == null || tileItem.rectTransform == null)
        {
            return fallbackOffset;
        }

        float tileWorldWidth = tileItem.rectTransform.rect.width * Mathf.Abs(tileItem.rectTransform.lossyScale.x);
        if (tileWorldWidth <= 0.0001f)
        {
            return fallbackOffset;
        }

        return tileWorldWidth * Mathf.Max(0f, widthFactor);
    }

    public float GetResolvedPopScaleMultiplier()
    {
        return IsPortraitOrientation() ? popScaleMultiplierPortrait : popScaleMultiplierLandscape;
    }

    public float GetResolvedTileSelectedScale()
    {
        float orientationScale = IsPortraitOrientation() ? tileSelectedScalePortrait : tileSelectedScaleLandscape;
        return orientationScale > 0f ? orientationScale : tileSelectedScale;
    }

    public bool IsPortraitOrientation()
    {
        return Screen.height >= Screen.width;
    }

    private void WarmupTilePool()
    {
        if (tilePrefab == null)
        {
            return;
        }

        var temp = GameServices.Pool.Get(tilePrefab.name, tilePrefab, transform);
        if (temp != null)
        {
            GameServices.Pool.Release(tilePrefab.name, temp);
        }
    }

    private void EnsureLayerDataReady()
    {
        if (tilePrefab == null)
        {
            Debug.LogError("GameLogic.tilePrefab is null, cannot initialize layers.");
            return;
        }

        bool invalidLayers = layers == null || layers.Count < layerCount || layers.Any(layer => layer == null);
        bool invalidTiles = tiles == null || tiles.Count == 0 || tiles.Any(tile => tile == null);
        if (invalidLayers || invalidTiles)
        {
            InitItems();
        }
        else
        {
            EnsureLayerDictReadyFromExistingTiles();
        }
    }

    private void EnsureLayerDictReadyFromExistingTiles()
    {
        bool hasExpectedKeys = layerDict != null && layerDict.Count >= layerCount;
        if (hasExpectedKeys)
        {
            bool missingAnyKey = false;
            for (int i = 0; i < layerCount; i++)
            {
                if (!layerDict.ContainsKey(i))
                {
                    missingAnyKey = true;
                    break;
                }
            }
            if (!missingAnyKey)
            {
                return;
            }
        }

        if (layerDict == null)
        {
            layerDict = new Dictionary<int, List<TileItem>>();
        }
        else
        {
            layerDict.Clear();
        }

        if (layerGridDict == null)
        {
            layerGridDict = new Dictionary<int, TileItem[,]>();
        }
        else
        {
            layerGridDict.Clear();
        }

        for (int i = 0; i < layerCount; i++)
        {
            layerDict[i] = new List<TileItem>();
            layerGridDict[i] = new TileItem[rowCount, columnCount];
        }

        if (layers != null)
        {
            int maxLayer = Mathf.Min(layerCount, layers.Count);
            for (int layerIndex = 0; layerIndex < maxLayer; layerIndex++)
            {
                var layerObj = layers[layerIndex];
                if (layerObj == null)
                {
                    continue;
                }

                int tileIndexInLayer = 0;
                for (int childIndex = 0; childIndex < layerObj.transform.childCount; childIndex++)
                {
                    TileItem tile = layerObj.transform.GetChild(childIndex).GetComponent<TileItem>();
                    if (tile == null)
                    {
                        continue;
                    }
                    tile.layer = layerIndex;
                    layerDict[layerIndex].Add(tile);
                    int row = tileIndexInLayer / columnCount;
                    int column = tileIndexInLayer % columnCount;
                    if (row >= 0 && row < rowCount && column >= 0 && column < columnCount)
                    {
                        layerGridDict[layerIndex][row, column] = tile;
                    }
                    tileIndexInLayer++;
                }
            }
        }

    }

    private void RestartRunCoroutine()
    {
        if (runCoroutine != null)
        {
            StopCoroutine(runCoroutine);
            runCoroutine = null;
        }
        runCoroutine = StartCoroutine(Run());
    }
    private IEnumerator Run()
    {

        GameServices.Audio.PlayEffect("麻将开始");
        EnsureLayerDataReady();
        if (layers == null || layers.Count == 0)
        {
            yield break;
        }

        int currentLayerIndex = 0;
        while (currentLayerIndex < layerCount && currentLayerIndex < layers.Count)
        {
            GameObject layer = layers[currentLayerIndex];
            if (layer == null)
            {
                currentLayerIndex++;
                continue;
            }
            layer.SetActive(true);

            int layerChildCount = layer.transform.childCount;
            Sequence layerTilesSequence = DOTween.Sequence();

            for (int j = 0; j < layerChildCount; j++)
            {
                GameObject tile = layer.transform.GetChild(j).gameObject;
                Image icon = tile.GetComponent<Image>();
                TileItem tileItem = tile.GetComponent<TileItem>();
                tile.transform.localScale = Vector3.zero;
 
                Sequence tileSequence = DOTween.Sequence();
                tileSequence.Append(tile.transform.DOScale(tileItem.oriScale, scaleTime));
                if(currentLayerIndex!=layerCount-1){
                    tileSequence.AppendInterval(grayWaitTime); // 等 0.2 秒
                    tileSequence.Append(
                    DOTween.To(() => icon.color, c => icon.color = c, new Color(grayScale, grayScale, grayScale,1f), 0.2f)
                    );
                }
                
                layerTilesSequence.Join(tileSequence);
            }
            StartCoroutine(AnimRoutine(layer.transform, scaleTime,1));
            /*
            Sequence layerSequence = DOTween.Sequence();
            layerSequence.AppendInterval(scaleTime);
            float targetScale = -1*(((layerChildCount-currentLayerIndex)*smallerFactor))+minTargetScale;
            float duration=moveAndScaleTime*targetScale;
            layerSequence.Append(layer.transform.DOScale(targetScale, duration));
            layerSequence.Join(layer.transform.DOMove(layer.transform.position + Vector3.right * layerMoveX*(layerCount-currentLayerIndex), duration));
            layerTilesSequence.Join(layerSequence); 
            Debug.Log(currentLayerIndex+ " layer scale: " + targetScale+"rate "+targetScale/duration);
            */
            //what happens if i add the following
            //tileSequence.Append(layer.transform.DOScale(smallerFactor,moveTime));
            if (currentLayerIndex == layerCount - 1 || currentLayerIndex == layers.Count - 1)
            {
                yield return layerTilesSequence.WaitForCompletion();
                
                currentLayerIndex++;
                isSpawning=false;
                currentLayer = layers.Count > 0 ? layers.Count - 1 : -1;
                if (AudioMgr.Instance != null)
                {
                    AudioMgr.Instance.Stop("麻将开始");
                }
            }
            else
            {
                yield return new WaitForSeconds(waitTime);
                 currentLayerIndex++;
            }
        }
    }
    private IEnumerator AnimRoutine(Transform target, float delay,int direction)
    {
        // 1) 先等待
        yield return new WaitForSeconds(delay);
        // 2) 每帧更新，直到条件成立
        while (isSpawning)
        {
            target.position += direction*Vector3.right * layerMoveX * Time.deltaTime;
            target.localScale = Vector3.one * (target.localScale.x-direction*smallerFactor*smallerFactor2);
            yield return null;
        }
        //target.localScale = Vector3.one * minTargetScale;
    }
    private void moveleft(){
        GameObject layer=layers[currentLayer];
        Sequence colorSequence = DOTween.Sequence();
        foreach (TileItem tile in layerDict[currentLayer])
        {
            colorSequence.Join(DOTween.To(() => tile.icon.color, c => tile.icon.color = c, Color.white, 0.2f));
        }
        colorSequence.OnComplete(() =>
        {
            layer.transform.DOMove(layer.transform.position+Vector3.right*(-layerOffsetX), 0.3f)
            .SetEase(Ease.OutBack)
            .OnComplete(() =>
            {
                // 移动结束
                isSpawning=false;
            });
            int layerLoopCount = layers != null ? layers.Count : 0;
            isSpawning=true;
            for (int i = 0; i < layerLoopCount; i++)
            {
                GameObject eachLayer=layers[i];
                StartCoroutine(AnimRoutine(eachLayer.transform, 0f,-1));
            }
        });
    }
    
    void OnValidate()
    {
        if (playShuffleAnimaition && Application.isPlaying)
        {
            RestartRunCoroutine();
            playShuffleAnimaition = false;
        }
    }

    public void RebuildTilesInEditor()
    {
        if (Application.isPlaying || isRebuildingInEditor)
        {
            return;
        }

        isRebuildingInEditor = true;
        try
        {
            if (tiles == null) tiles = new List<GameObject>();
            if (layers == null) layers = new List<GameObject>();

            for (int i = tiles.Count - 1; i >= 0; i--)
            {
                if (tiles[i] != null) DestroyImmediate(tiles[i]);
            }
            for (int i = layers.Count - 1; i >= 0; i--)
            {
                if (layers[i] != null) DestroyImmediate(layers[i]);
            }

            layers.Clear();
            tiles.Clear();
            InitItems();
        }
        finally
        {
            isRebuildingInEditor = false;
        }
    }
    void OnApplicationQuit()
    {
        SaveRuntimeConfig();
    }

    private string GetRuntimeConfigPath()
    {
        return Path.Combine(Application.persistentDataPath, RuntimeConfigFileName);
    }

    private void SaveRuntimeConfig()
    {
        var data = new RuntimeConfigData
        {
            columnOffset = columnOffset,
            rowOffset = rowOffset,
            layerCount = layerCount,
            rowCount = rowCount,
            columnCount = columnCount,
            tileScale = tileScale
        };

        var json = JsonUtility.ToJson(data, true);
        File.WriteAllText(GetRuntimeConfigPath(), json);
    }

    private void LoadRuntimeConfig()
    {
        var path = GetRuntimeConfigPath();
        if (!File.Exists(path))
        {
            return;
        }

        var json = File.ReadAllText(path);
        var data = JsonUtility.FromJson<RuntimeConfigData>(json);
        if (data == null)
        {
            return;
        }

        columnOffset = data.columnOffset;
        rowOffset = data.rowOffset;
        layerCount = data.layerCount;
        rowCount = data.rowCount;
        columnCount = data.columnCount;
        tileScale = data.tileScale;
    }

    void InitItems()
    {/*
        initLayer obj->
        instantiate each tile with location 
        set layer for each tile
        loop throught each tile, add scale animation 
        when scale animation is complete, Start layer location animation 
    */
    if (layers == null) layers = new List<GameObject>();
    if (tiles == null) tiles = new List<GameObject>();
    if (layerDict == null) layerDict = new Dictionary<int, List<TileItem>>();
    if (layerGridDict == null) layerGridDict = new Dictionary<int, TileItem[,]>();
    layers.Clear();
    tiles.Clear();
    layerDict.Clear();
    layerGridDict.Clear();
    int countPerLayer = rowCount * columnCount;
    GameObject layer=null;
    for(int i=0; i<layerCount; i++){
        layer = new GameObject("Layer"+i);
        layer.transform.SetParent(transform);
        layer.transform.localPosition = new Vector3(-layerOffsetX*i, 0, 0);
        layer.transform.localScale = Vector3.one;
        layers.Add(layer);
        layer.SetActive(false);
        layerDict[i]=new List<TileItem>();
        layerGridDict[i] = new TileItem[rowCount, columnCount];
        List<int> layerIds = TileIdLibrary.BuildIdsForLayer(i, layerCount, countPerLayer);
        int layerIdCursor = 0;
        
        for(int j=rowCount; j>0; j--){
            for(int k=0; k<columnCount; k++){
                var tile = GameServices.Pool.Get(tilePrefab.name, tilePrefab, layer.transform);
                if (tile == null) continue;
                tile.name = tilePrefab.name;
                TileItem tileItem = tile.GetComponent<TileItem>();
                tileItem.layer=i;
                tileItem.spId=layerIds[layerIdCursor];
                layerIdCursor++;
                tileItem.UpdateContent();
               //tile.transform.localPosition = new Vector3(k * columnOffset, j * rowOffset, 0);
                float centeredX = (k - (columnCount - 1) * 0.5f) * columnOffset;
                float centeredY = (j-1 - (rowCount - 1) * 0.5f) * rowOffset;
                tile.transform.localPosition = new Vector3(centeredX, centeredY, 0f);
 
                tile.transform.localScale = Vector3.one * tileScale; // 这里改成你想要的缩放
                tileItem.InitItem();
                tiles.Add(tile); 
                layerDict[i].Add(tileItem);
                int row = rowCount - j;
                int column = k;
                layerGridDict[i][row, column] = tileItem;
                /*
                tiles[j*columnCount+k].transform.DOScale(Vector3.one*0.75f, 0.25f);
                tiles[j*columnCount+k].transform.DOMove(layers[i].transform.position, 0.3f).SetEase(Ease.Linear).OnComplete(() =>
                {
                    AudioMgr.Instance.Play("Put", AudioMgr.AudioType.Effect);
                });*/
            }
        }
    }
        tileItems = new List<TileItem>(GetComponentsInChildren<TileItem>());
        /*
        foreach (var item in tileItems)
        {
            if (!layerDict.TryGetValue(item.layer, out var list))
            {
                list = new List<TileItem>();
                layerDict[item.layer] = list;
            }
            list.Add(item);
        }
        */
        /*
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
        }*/
    }

   
    void InitSlotData()
    {}

    /// <summary>
    /// 获取RectTransform在世界坐标中的矩形范围
    /// </summary>
    

    public void SelectItem(TileItem item)
    {
        bool blockedUp = CheckUpHasItem(item);
        if (!blockedUp)
        {
                selectedId=item.spId;
                //tileSlots.AddSlot(item.spId, item.transform.position, true);
                
                //RemoveItem(item);
                //Debug.Log($"[TileClick] accepted -> pool release prefab={tilePrefab.name}");
                //GameServices.Pool.Release(tilePrefab.name, item.gameObject);
           
        }
    }

    void RemoveItem(TileItem item)
    {
        tileItems.Remove(item);

        foreach (var blocks in blockDict.Values)
            blocks.Remove(item);

        blockDict.Remove(item);

        if (layerDict.TryGetValue(item.layer, out var layerList))
            layerList.Remove(item);
    }

    bool CheckUpHasItem(TileItem item)
    {
        if (!blockDict.TryGetValue(item, out var blocks)) return false;

        int itemLayer = item.layer;
        foreach (var block in blocks)
        {
            if (block.layer > itemLayer)
            {
                Debug.Log("blocked by upper");
                return true;
            }
        }
        return false;
    }


}