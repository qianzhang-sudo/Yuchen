using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UI;

public class GameRoot : MonoSingleton<GameRoot>
{
    [LunaPlaygroundField("targetStepCount（目标步数）", 0, "游戏跳转参数")]
    public int targetStepCount = 999;
    [LunaPlaygroundField("targetCompleteCount（目标完成次数）", 0, "游戏跳转参数")]
    public int targetCompleteCount = 999;
    public Light curLight;
    [LunaPlaygroundField("lightIntensity（平行光强度）", 0, "游戏玩法参数")]
    public float lightIntensity = 1f;
    [LunaPlaygroundField("lightColor（平行光颜色）", 0, "游戏玩法参数")]
    public Color lightColor = Color.white;
    [LunaPlaygroundField("ambientColor（环境光颜色）", 0, "游戏玩法参数")]
    public Color ambientColor = new Color(1f, 0.95f, 0.95f);
    [LunaPlaygroundField("ambientIntensity（环境光强度）", 0, "游戏玩法参数")]
    public float ambientIntensity = 1.2f;
    public Transform rotatableTransform;
    [LunaPlaygroundField("rotationEuler（旋转角度）", 0, "游戏玩法参数")]
    public Vector3 rotationEuler = new Vector3(90f, 0f, 0f);
    [LunaPlaygroundField("hexaColor（六边形颜色）", 0, "游戏玩法参数")]
    public Color hexaColor;
    [LunaPlaygroundField("bottomColor（底部颜色）", 0, "游戏玩法参数")]
    public Color bottomColor;
    [LunaPlaygroundField("matMetal（材质金属度）", 0, "游戏玩法参数")]
    [Range(0, 1)]
    public float matMetal = 0f;
    [LunaPlaygroundField("matSmooth（材质光滑度）", 0, "游戏玩法参数")]
    [Range(0, 1)]
    public float matSmooth = 0f;
    [LunaPlaygroundAsset("bgTexture（背景图片）", 0, "资源文件")]
    public Texture bgTexture;
    [LunaPlaygroundAsset("buttonTexture（按钮图片）", 0, "资源文件")]
    public Texture buttonTexture;
    [LunaPlaygroundAsset("arrowTexture（箭头图片）", 0, "资源文件")]
    public Texture arrowTexture;
    public Material hexaMat;
    public Material bottomMat;
    int curStepCount = 0;
    int curCompleteCount = 0;
    bool isBGMPlay = false;
    Dictionary<Transform, Vector3> originalHexPositions = new Dictionary<Transform, Vector3>();
    Dictionary<Transform, Quaternion> originalHexRotations = new Dictionary<Transform, Quaternion>();
    public Image titleImg;
    [LunaPlaygroundField("titleColor（标题颜色）", 0, "游戏玩法参数")]
    public Color titleColor = Color.black;
    [LunaPlaygroundAsset("fingerTexture（手指图片）", 0, "资源文件")]
    public Texture fingerTexture;
    [LunaPlaygroundAsset("plamTexture（手掌图片）", 0, "资源文件")]
    public Texture plamTexture;
    [LunaPlaygroundField("isUseColorIndex（是否使用颜色索引）", 0, "游戏玩法参数")]
    public bool isUseColorIndex = false;
    [LunaPlaygroundField("hexaColor（颜色配置）", 0, "游戏玩法参数")]
    public Color[] hexaColors = new Color[] { };

    new void Awake()
    {
        base.Awake();
        if (!isUseColorIndex)
        {
            hexaMat.color = hexaColor;
        }
        bottomMat.color = bottomColor;
        if (curLight != null)
        {
            curLight.intensity = lightIntensity;
            curLight.color = lightColor;
        }
        RenderSettings.ambientMode = AmbientMode.Flat;
        RenderSettings.ambientLight = Color.black;
        if (rotatableTransform != null)
        {
            rotatableTransform.eulerAngles = rotationEuler;
        }
        titleImg.color = titleColor;
        RecordInfo();
    }

    public void AddTargetStepCount()
    {
        curStepCount++;
        if (curStepCount >= targetStepCount)
        {
            Utils.OpenStore();
        }
    }

    public void AddTargetCompleteCount()
    {
        curCompleteCount++;
        if (curCompleteCount >= targetCompleteCount)
        {
            Utils.OpenStore();
        }
    }

    public void PlayBGM()
    {
        if (!isBGMPlay)
        {
            AudioMgr.Instance.Play("bgm", AudioMgr.AudioType.BGM, true);
            isBGMPlay = true;
        }
    }

    void RecordInfo()
    {
        var itemList = GetComponentsInChildren<HexItem>();
        foreach (var item in itemList)
        {
            int hexCount = item.transform.GetChild(0).childCount;
            for (int j = 0; j < hexCount; j++)
            {
                var hex = item.transform.GetChild(0).GetChild(j);
                originalHexPositions[hex] = hex.position;
                originalHexRotations[hex] = hex.rotation;
            }
        }
    }

    public Vector3 GetHexPosInfo(Transform hex)
    {
        if (originalHexPositions.ContainsKey(hex))
        {
            return originalHexPositions[hex];
        }
        return Vector3.zero;
    }

    public Quaternion GetHexRotInfo(Transform hex)
    {
        if (originalHexRotations.ContainsKey(hex))
        {
            return originalHexRotations[hex];
        }
        return Quaternion.identity;
    }
}