using UnityEngine;
using System.Collections.Generic;

/// <summary>
/// 粒子播放管理器，基于对象池管理粒子特效的播放和回收
/// </summary>
public class ParticlePlayManager : Singleton<ParticlePlayManager>
{
    // 存储每个粒子对象的定时器ID，用于取消延时回收
    private Dictionary<GameObject, int> m_particleTimers = new Dictionary<GameObject, int>();
    
    /// <summary>
    /// 播放粒子特效
    /// </summary>
    /// <param name="particlePrefab">粒子预制体</param>
    /// <param name="position">播放位置</param>
    /// <param name="rotation">旋转角度</param>
    /// <param name="parent">父物体（可选）</param>
    /// <returns>粒子对象</returns>
    public GameObject PlayParticle(GameObject particlePrefab, Vector3 position, Quaternion rotation, Transform parent = null)
    {
        if (particlePrefab == null)
        {
            Debug.LogError("ParticlePlayManager.PlayParticle: 粒子预制体为空！");
            return null;
        }
        
        // 使用预制体名称作为对象池的名字
        string poolName = particlePrefab.name;
        
        // 从对象池获取粒子对象
        GameObject particleObj = ObjectPoolManager.Instance.Get(poolName, particlePrefab, parent);
        if (particleObj == null)
        {
            Debug.LogError($"ParticlePlayManager.PlayParticle: 无法从对象池获取粒子对象 {poolName}！");
            return null;
        }
        
        // 设置位置和旋转
        particleObj.transform.position = position;
        particleObj.transform.rotation = rotation;
        
        // 获取该对象及其所有子物体上的粒子系统并播放
        ParticleSystem[] particleSystems = particleObj.GetComponentsInChildren<ParticleSystem>();
        float maxDuration = 0f;
        
        foreach (ParticleSystem ps in particleSystems)
        {
            // 播放粒子
            ps.Play();
            
            // 计算粒子播放的总时长（包括生命周期和初始延迟）
            float duration = ps.main.duration + ps.main.startLifetime.constantMax + ps.main.startDelay.constantMax;
            
            // 如果粒子系统是循环的，记录错误并跳过
            if (ps.main.loop)
            {
                Debug.LogWarning($"ParticlePlayManager: 粒子系统 {ps.name} 是循环播放的，不应使用自动回收！");
                continue;
            }
            
            // 找出最长的播放时长
            if (duration > maxDuration)
            {
                maxDuration = duration;
            }
        }
        
        // 如果之前有定时器，先移除
        if (m_particleTimers.ContainsKey(particleObj))
        {
            TimerMgr.Instance.RemoveTimer(m_particleTimers[particleObj]);
            m_particleTimers.Remove(particleObj);
        }
        
        // 根据最长播放时长设置延时回收
        if (maxDuration > 0)
        {
            int timerId = TimerMgr.Instance.CreateNewTimer(maxDuration, () => 
            {
                RecycleParticle(poolName, particleObj);
            }, false, true, false);
            
            m_particleTimers[particleObj] = timerId;
        }
        else
        {
            // 如果没有找到有效的粒子系统，立即回收
            Debug.LogWarning($"ParticlePlayManager: 粒子对象 {particleObj.name} 没有有效的粒子系统，将立即回收！");
            RecycleParticle(poolName, particleObj);
            return null;
        }
        
        return particleObj;
    }
    
    /// <summary>
    /// 立即停止并回收粒子
    /// </summary>
    /// <param name="poolName">对象池名称</param>
    /// <param name="particleObj">粒子对象</param>
    public void StopAndRecycleParticle(string poolName, GameObject particleObj)
    {
        if (particleObj == null) return;
        
        // 停止所有粒子系统
        ParticleSystem[] particleSystems = particleObj.GetComponentsInChildren<ParticleSystem>();
        foreach (ParticleSystem ps in particleSystems)
        {
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        }
        
        // 取消定时器
        if (m_particleTimers.ContainsKey(particleObj))
        {
            TimerMgr.Instance.RemoveTimer(m_particleTimers[particleObj]);
            m_particleTimers.Remove(particleObj);
        }
        
        // 回收到对象池
        RecycleParticle(poolName, particleObj);
    }
    
    /// <summary>
    /// 回收粒子对象到对象池
    /// </summary>
    private void RecycleParticle(string poolName, GameObject particleObj)
    {
        if (particleObj == null) return;
        
        // 从定时器字典中移除
        if (m_particleTimers.ContainsKey(particleObj))
        {
            m_particleTimers.Remove(particleObj);
        }
        
        // 确保所有粒子系统都已停止
        ParticleSystem[] particleSystems = particleObj.GetComponentsInChildren<ParticleSystem>();
        foreach (ParticleSystem ps in particleSystems)
        {
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        }
        
        // 放回对象池
        ObjectPoolManager.Instance.Release(poolName, particleObj);
    }
    
    /// <summary>
    /// 清理所有粒子定时器
    /// </summary>
    private void ClearAllTimers()
    {
        foreach (var timerId in m_particleTimers.Values)
        {
            TimerMgr.Instance.RemoveTimer(timerId);
        }
        m_particleTimers.Clear();
    }
    
    private void OnDestroy()
    {
        ClearAllTimers();
    }
}