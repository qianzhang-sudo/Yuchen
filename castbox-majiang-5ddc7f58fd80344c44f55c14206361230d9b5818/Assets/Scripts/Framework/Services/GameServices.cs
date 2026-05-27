using UnityEngine;

public static class GameServices
{
    private static IAudioService _audio;
    private static IPoolService _pool;
    private static ITimerService _timer;
    private static IEffectService _effect;
    private static IStarService _star;

    private static readonly IAudioService NullAudio = new NullAudioService();
    private static readonly IPoolService NullPool = new NullPoolService();
    private static readonly ITimerService NullTimer = new NullTimerService();
    private static readonly IEffectService NullEffect = new NullEffectService();
    private static readonly IStarService NullStar = new NullStarService();

    public static IAudioService Audio => _audio ?? NullAudio;
    public static IPoolService Pool => _pool ?? NullPool;
    public static ITimerService Timer => _timer ?? NullTimer;
    public static IEffectService Effect => _effect ?? NullEffect;
    public static IStarService Star => _star ?? NullStar;

    public static void SetAudioService(IAudioService service)
    {
        _audio = service;
    }

    public static void SetPoolService(IPoolService service)
    {
        _pool = service;
    }

    public static void SetTimerService(ITimerService service)
    {
        _timer = service;
    }

    public static void SetEffectService(IEffectService service)
    {
        _effect = service;
    }

    public static void SetStarService(IStarService service)
    {
        _star = service;
    }
//
    private sealed class NullAudioService : IAudioService
    {
        public void PlayEffect(string clipName) { }
        public void PlayDefaultBgm(bool loop) { }
    }

    private sealed class NullPoolService : IPoolService
    {
        public GameObject Get(string key, GameObject prefab, Transform parent) => null;
        public void Release(string key, GameObject instance) { }
    }

    private sealed class NullTimerService : ITimerService
    {
        public int CreateTimer(float delay, System.Action callback) => -1;
        public int CreateTimer(float delay, System.Action callback, bool isLoop, bool useRealTime, bool executeImmediately) => -1;
        public void RemoveTimer(int timerId) { }
    }

    private sealed class NullEffectService : IEffectService
    {
        public void ShowBreakEffect(Vector3 position, Transform parent = null) { }
        public void HideGuide() { }
    }

    private sealed class NullStarService : IStarService
    {
        public void DoStarFlyEffect(Vector3 position, GameObject starObject) { }
    }
}
