using UnityEngine;
using UnityEditor;
using System.IO;

[System.Serializable]
public class AELayer {
    public string name;
    public float x;
    public float y;
    public float scaleX;
    public float scaleY;
    public float rotation;
}

[System.Serializable]
public class AESceneData {
    public AELayer[] layers;
}

public class AEImporter : EditorWindow {
    
    [MenuItem("Tools/一键生成AE场景")]
    public static void ImportAEScene() {
        // 选择你拖入 Unity 的那个 JSON 文件
        string path = EditorUtility.OpenFilePanel("选择拖入 Unity 的 SceneData.json", Application.dataPath, "json");
        if (string.IsNullOrEmpty(path)) return;

        string jsonContent = File.ReadAllText(path);
        AESceneData data = JsonUtility.FromJson<AESceneData>(jsonContent);

        GameObject root = new GameObject("Generated_AE_Scene");

        // 倒序遍历还原图层遮挡关系
        for (int i = data.layers.Length - 1; i >= 0; i--) {
            var layer = data.layers[i];
            GameObject obj = new GameObject(layer.name);
            obj.transform.SetParent(root.transform);

            // 转换坐标 (缩放比例为 1:100)
            obj.transform.position = new Vector3(layer.x * 0.01f, -layer.y * 0.01f, 0);
            obj.transform.rotation = Quaternion.Euler(0, 0, -layer.rotation);
            // 匹配 AE 的缩放 (由于图片是原尺寸导入，只需还原AE里的百分比缩放)
            obj.transform.localScale = new Vector3(layer.scaleX * 0.01f, layer.scaleY * 0.01f, 1);

            SpriteRenderer sr = obj.AddComponent<SpriteRenderer>();
            sr.sortingOrder = data.layers.Length - i;

            // 自动在 Unity 工程内寻找对应的切图
            string[] guids = AssetDatabase.FindAssets(layer.name + " t:Sprite");
            if (guids.Length > 0) {
                string assetPath = AssetDatabase.GUIDToAssetPath(guids[0]);
                sr.sprite = AssetDatabase.LoadAssetAtPath<Sprite>(assetPath);
            } else {
                Debug.LogWarning("找不到图片: " + layer.name + "，请确保图片已设为 Sprite 格式。");
            }
        }
        
        // 居中整个场景
        if(root.transform.childCount > 0) {
             root.transform.position = new Vector3(-root.transform.GetChild(0).position.x, -root.transform.GetChild(0).position.y, 0);
        }
       
        Debug.Log("🎉 场景生成完美结束！");
    }
}