using System;
using UnityEngine;

public static class FrameworkServiceRegistration
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    private static void RegisterFrameworkServices()
    {
        GameServices.SetAudioService(new FrameworkAudioService());
        GameServices.SetPoolService(new FrameworkPoolService());
        GameServices.SetTimerService(new FrameworkTimerService());
    }

    private sealed class FrameworkAudioService : IAudioService
    {
        public void PlayEffect(string clipName)
        {
            if (AudioMgr.Instance == null)
            {
                return;
            }

            AudioMgr.Instance.Play(clipName, AudioMgr.AudioType.Effect);
        }

        public void PlayDefaultBgm(bool loop)
        {
            if (AudioMgr.Instance == null || AudioMgr.Instance.BGM == null)
            {
                return;
            }

            AudioMgr.Instance.Play(AudioMgr.Instance.BGM.name, AudioMgr.AudioType.BGM, loop);
        }
    }

    private sealed class FrameworkPoolService : IPoolService
    {
        public GameObject Get(string key, GameObject prefab, Transform parent)
        {
            if (ObjectPoolManager.Instance == null)
            {
                return null;
            }

            return ObjectPoolManager.Instance.Get(key, prefab, parent);
        }

        public void Release(string key, GameObject instance)
        {
            if (ObjectPoolManager.Instance == null)
            {
                return;
            }

            ObjectPoolManager.Instance.Release(key, instance);
        }
    }

    private sealed class FrameworkTimerService : ITimerService
    {
        public int CreateTimer(float delay, Action callback)
        {
            if (TimerMgr.Instance == null)
            {
                return -1;
            }

            return TimerMgr.Instance.CreateNewTimer(delay, () => callback?.Invoke());
        }

        public int CreateTimer(float delay, Action callback, bool isLoop, bool useRealTime, bool executeImmediately)
        {
            if (TimerMgr.Instance == null)
            {
                return -1;
            }

            return TimerMgr.Instance.CreateNewTimer(delay, () => callback?.Invoke(), isLoop, useRealTime, executeImmediately);
        }

        public void RemoveTimer(int timerId)
        {
            if (TimerMgr.Instance == null)
            {
                return;
            }

            TimerMgr.Instance.RemoveTimer(timerId);
        }
    }
}
