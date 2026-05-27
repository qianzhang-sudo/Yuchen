
using System.Collections.Generic;
using UnityEngine;
#if UNITY_EDITOR
using UnityEditor;
#endif

public class GameConfig : MonoSingleton<GameConfig>
{
    [LunaPlaygroundField("targetStepCount（目标步数）", 0, "游戏跳转参数")]
    public int targetStepCount = 999;
    [LunaPlaygroundField("targetCompleteCount（目标完成次数）", 0, "游戏跳转参数")]
    public int targetCompleteCount = 999;
    [LunaPlaygroundField("targetLevel（目标关卡）", 0, "游戏跳转参数")]
    public int targetLevel = 999;
    [LunaPlaygroundField("cycleStepCount（操作循环步数）", 0, "游戏跳转参数")]
    public int cycleStepCount = 3;
    int curStepCount = 0;
    int curCompleteCount = 0;
    [LunaPlaygroundField("MaxIdleTime（最大空闲时间）", 0, "游戏跳转参数")]
    public float MaxIdleTime = 8f;
    float curIdleTime = 0f;
    bool isStartIdle = false;
    bool isPlayBGM = false;
    [LunaPlaygroundAsset("背景图", 0, "资源文件")]
    public Texture2D bgSprite;

    [LunaPlaygroundAsset("方块图标1", 0, "资源文件")]
    public Texture2D tileSprite1;
    [LunaPlaygroundAsset("方块图标2", 0, "资源文件")]
    public Texture2D tileSprite2;
    [LunaPlaygroundAsset("方块图标3", 0, "资源文件")]
    public Texture2D tileSprite3;
    [LunaPlaygroundAsset("方块图标4", 0, "资源文件")]
    public Texture2D tileSprite4;

    [LunaPlaygroundAsset("方块图标5", 0, "资源文件")]
    public Texture2D tileSprite5;
    [LunaPlaygroundAsset("方块图标6", 0, "资源文件")]
    public Texture2D tileSprite6;
    [LunaPlaygroundAsset("方块图标7", 0, "资源文件")]
    public Texture2D tileSprite7;
    [LunaPlaygroundAsset("方块图标8", 0, "资源文件")]
    public Texture2D tileSprite8;

    [LunaPlaygroundAsset("星星音效", 0, "资源文件")]
    public AudioClip star;
    [LunaPlaygroundAsset("点击音效", 0, "资源文件")]
    public AudioClip click;
    [LunaPlaygroundAsset("完成音效", 0, "资源文件")]
    public AudioClip complete;
    [LunaPlaygroundAsset("放入插槽音效", 0, "资源文件")]
    public AudioClip put;

    void Update()
    {
        if (isStartIdle)
        {
            curIdleTime += Time.deltaTime;
        }
    }

    public void AddTargetStepCount()
    {
        curStepCount++;
        if (curStepCount >= targetStepCount || cycleStepCount <= 0)
        {
            cycleStepCount--;
            curStepCount = 0;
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

    public void OpRecord()
    {
        isStartIdle = true;
        if (curIdleTime >= MaxIdleTime)
        {
            Utils.OpenStore();
        }
        curIdleTime = 0f;
    }

    public void PlayBGM()
    {
        if (!isPlayBGM)
        {
            if (AudioMgr.Instance.BGM != null)
            {
                AudioMgr.Instance.Play(AudioMgr.Instance.BGM.name, AudioMgr.AudioType.BGM, true);
            }
            isPlayBGM = true;
            EffectMgr.Instance.HideGuide();
        }
    }
}
