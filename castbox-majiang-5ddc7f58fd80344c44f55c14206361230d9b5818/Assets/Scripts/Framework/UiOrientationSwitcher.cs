using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using System;
using System.IO;
using System.Text;
using UnityEngine.Networking;

public class UiOrientationSwitcher : MonoBehaviour
{
    private const string DebugLogPath = "/Users/yuchenhuang/unity_porjects/projects/majiang/.cursor/debug-9faeb8.log";
    private const string DebugSessionId = "9faeb8";
    private const string DebugRunId = "playworks-compare";

    [Header("将两套 UI 根节点拖拽到这里")]
    public List<GameObject> PortraitRoot; // 竖屏用内容
    public List<GameObject> LandscapeRoot; // 横屏用内容

    public Transform levelRoot;
    public Transform slots;
    public Transform star;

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

    private void Start()
    {
        // 启动时立即应用一次
        Apply(OrientationWatcher.Instance.CurrentOrientation);

        // 订阅方向变化事件
        OrientationWatcher.Instance.OnOrientationChanged += HandleOrientationChanged;
    }

    private void OnDestroy()
    {
        if (OrientationWatcher.Instance != null)
        {
            OrientationWatcher.Instance.OnOrientationChanged -= HandleOrientationChanged;
        }
    }

    private void HandleOrientationChanged(AspectOrientation newOrientation, bool toPortrait, bool toLandscape)
    {
        Apply(newOrientation);
    }

    private void Apply(AspectOrientation orientation)
    {
        bool portrait = orientation == AspectOrientation.Portrait;
        if (PortraitRoot != null)
        {
            for (int i = 0; i < PortraitRoot.Count; i++)
            {
                PortraitRoot[i].SetActive(portrait);
            }
        }
        if (LandscapeRoot != null)
        {
            for (int i = 0; i < LandscapeRoot.Count; i++)
            {
                LandscapeRoot[i].SetActive(!portrait);
            }
        }

        if (portrait)
        {
            /*
            levelRoot.localPosition = new Vector3(0, 0, 0);
            slots.localPosition = new Vector3(0, 0, 0);
            star.localPosition = new Vector3(0, star.localPosition.y, 0);
            levelRoot.localScale = Vector3.one * 0.65f;
            slots.localScale = Vector3.one * 0.65f;
            star.localScale = Vector3.one;
            */
        }
        else
        {
            /*
            levelRoot.localPosition = new Vector3(400, -210, 0);
            slots.localPosition = new Vector3(-589, 565, 0);
            star.localPosition = new Vector3(400, star.localPosition.y, 0);
            levelRoot.localScale = new Vector3(0.9f, 0.9f, 0.9f);
            slots.localScale = new Vector3(0.9f, 0.9f, 0.9f);
            star.localScale = new Vector3(1.5f, 1.5f, 1.5f);
            */
        }

        // #region agent log
        DebugLog(
            "H2",
            "UiOrientationSwitcher.cs:Apply:orientation-layout",
            "Applied orientation-dependent root transform",
            $"orientation={orientation}, portrait={portrait}, screen={Screen.width}x{Screen.height}, levelRootScale={levelRoot.localScale}, slotsScale={slots.localScale}, levelRootPos={levelRoot.localPosition}, slotsPos={slots.localPosition}"
        );
        // #endregion
    }
}