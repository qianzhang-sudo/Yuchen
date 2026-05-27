using UnityEngine;

public static class GameplayServiceRegistration
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    private static void RegisterGameplayServices()
    {
        GameServices.SetEffectService(new GameplayEffectService());
        GameServices.SetStarService(new GameplayStarService());
    }

    private sealed class GameplayEffectService : IEffectService
    {
        public void ShowBreakEffect(Vector3 position, Transform parent = null)
        {
            if (EffectMgr.Instance == null)
            {
                return;
            }

            EffectMgr.Instance.PlayFlowerEffect(position, parent);
        }

        public void HideGuide()
        {
            if (EffectMgr.Instance == null)
            {
                return;
            }

            EffectMgr.Instance.HideGuide();
        }
    }

    private sealed class GameplayStarService : IStarService
    {
        public void DoStarFlyEffect(Vector3 position, GameObject starObject)
        {
            if (StarMgr.Instance == null)
            {
                return;
            }

            StarMgr.Instance.DoStarFlyEffect(position, starObject);
        }
    }
}
