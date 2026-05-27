using System;
using UnityEngine;

public interface IAudioService
{
    void PlayEffect(string clipName);
    void PlayDefaultBgm(bool loop);
}

public interface IPoolService
{
    GameObject Get(string key, GameObject prefab, Transform parent);
    void Release(string key, GameObject instance);
}

public interface ITimerService
{
    int CreateTimer(float delay, Action callback);
    int CreateTimer(float delay, Action callback, bool isLoop, bool useRealTime, bool executeImmediately);
    void RemoveTimer(int timerId);
}

public interface IEffectService
{
    void ShowBreakEffect(Vector3 position, Transform parent = null);
    void HideGuide();
}

public interface IStarService
{
    void DoStarFlyEffect(Vector3 position, GameObject starObject);
}
