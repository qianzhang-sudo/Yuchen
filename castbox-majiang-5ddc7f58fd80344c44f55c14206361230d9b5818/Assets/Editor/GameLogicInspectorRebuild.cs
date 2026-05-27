using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

[CustomEditor(typeof(GameLogic))]
[CanEditMultipleObjects]
public class GameLogicInspectorRebuild : Editor
{
    private static readonly HashSet<int> PendingRebuildIds = new HashSet<int>();

    public override void OnInspectorGUI()
    {
        EditorGUI.BeginChangeCheck();
        DrawDefaultInspector();
        if (!EditorGUI.EndChangeCheck())
        {
            return;
        }

        foreach (Object targetObject in targets)
        {
            var logic = targetObject as GameLogic;
            if (logic == null)
            {
                continue;
            }

            int logicInstanceId = logic.GetInstanceID();
            if (!PendingRebuildIds.Add(logicInstanceId))
            {
                continue;
            }

            EditorApplication.delayCall += () =>
            {
                PendingRebuildIds.Remove(logicInstanceId);
                if (logic == null)
                {
                    return;
                }

                logic.RebuildTilesInEditor();
            };
        }
    }
}
