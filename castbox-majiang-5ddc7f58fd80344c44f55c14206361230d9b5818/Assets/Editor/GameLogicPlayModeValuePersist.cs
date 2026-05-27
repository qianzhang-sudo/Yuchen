using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

[InitializeOnLoad]
public static class GameLogicPlayModeValuePersist
{
    private const string SessionKey = "GameLogic.PlayModePersist.Values";

    [System.Serializable]
    private class PersistedValues
    {
        public int columnOffset;
        public int rowOffset;
        public int layerCount;
        public int rowCount;
        public int columnCount;
        public float tileScale;
        public float layerOffsetX;
        public float scaleTime;
        public float moveTime;
    }

    static GameLogicPlayModeValuePersist()
    {
        EditorApplication.playModeStateChanged += OnPlayModeStateChanged;
    }

    private static void OnPlayModeStateChanged(PlayModeStateChange state)
    {
        if (state == PlayModeStateChange.ExitingPlayMode)
        {
            CaptureFromPlayMode();
            return;
        }

        if (state == PlayModeStateChange.EnteredEditMode)
        {
            ApplyToEditMode();
        }
    }

    private static void CaptureFromPlayMode()
    {
        var runtimeLogic = Object.FindObjectOfType<GameLogic>();
        if (runtimeLogic == null)
        {
            SessionState.EraseString(SessionKey);
            return;
        }

        var values = new PersistedValues
        {
            columnOffset = runtimeLogic.columnOffset,
            rowOffset = runtimeLogic.rowOffset,
            layerCount = runtimeLogic.layerCount,
            rowCount = runtimeLogic.rowCount,
            columnCount = runtimeLogic.columnCount,
            tileScale = runtimeLogic.tileScale,
            layerOffsetX = runtimeLogic.layerOffsetX,
            scaleTime = runtimeLogic.scaleTime,
            moveTime = runtimeLogic.moveTime
        };

        SessionState.SetString(SessionKey, JsonUtility.ToJson(values));
    }

    private static void ApplyToEditMode()
    {
        string payload = SessionState.GetString(SessionKey, string.Empty);
        if (string.IsNullOrEmpty(payload))
        {
            return;
        }

        SessionState.EraseString(SessionKey);
        var values = JsonUtility.FromJson<PersistedValues>(payload);
        if (values == null)
        {
            return;
        }

        var editLogic = Object.FindObjectOfType<GameLogic>();
        if (editLogic == null)
        {
            return;
        }

        Undo.RecordObject(editLogic, "Apply GameLogic Play Mode Values");
        editLogic.columnOffset = values.columnOffset;
        editLogic.rowOffset = values.rowOffset;
        editLogic.layerCount = values.layerCount;
        editLogic.rowCount = values.rowCount;
        editLogic.columnCount = values.columnCount;
        editLogic.tileScale = values.tileScale;
        editLogic.layerOffsetX = values.layerOffsetX;
        editLogic.scaleTime = values.scaleTime;
        editLogic.moveTime = values.moveTime;

        EditorUtility.SetDirty(editLogic);
        if (editLogic.gameObject.scene.IsValid())
        {
            EditorSceneManager.MarkSceneDirty(editLogic.gameObject.scene);
        }

        EditorApplication.delayCall += () =>
        {
            if (editLogic != null)
            {
                editLogic.RebuildTilesInEditor();
            }
        };
    }
}
