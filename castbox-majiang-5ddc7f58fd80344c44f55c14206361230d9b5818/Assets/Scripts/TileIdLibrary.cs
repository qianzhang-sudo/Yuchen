using System;
using System.Collections.Generic;
using UnityEngine;

public static class TileIdLibrary
{
    // top-layer mapping: key 0 means the maximum layer value (topmost layer).
    private static readonly Dictionary<int, int[]> LayerOverridesByTopIndex = new Dictionary<int, int[]>
    {
        { 0, new[] { 16, 38, 11, 32, 9, 22, 8, 16, 11, 36, 28, 13, 32, 9, 17, 36, 20, 22, 8, 13, 38, 20, 17, 28 } }
    };

    public static readonly int[] DefaultPool =
    {
        16, 38, 11, 32, 9, 22, 8, 16, 11, 36, 28, 13, 32, 9, 17, 36, 20, 22, 8, 13, 38, 20, 17, 28
    };

    public static List<int> BuildLayerPairIds(int countPerLayer)
    {
        return BuildLayerPairIds(countPerLayer, DefaultPool);
    }

    public static List<int> BuildLayerPairIds(int countPerLayer, IReadOnlyList<int> pool)
    {
        if (countPerLayer <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(countPerLayer), "countPerLayer must be positive.");
        }

        if (countPerLayer % 2 != 0)
        {
            throw new ArgumentException("countPerLayer must be even to form pairs.", nameof(countPerLayer));
        }

        if (pool == null || pool.Count == 0)
        {
            throw new ArgumentException("pool must contain at least one tile id.", nameof(pool));
        }

        int pairCount = countPerLayer / 2;
        List<int> ids = new List<int>(countPerLayer);
        for (int i = 0; i < pairCount; i++)
        {
            int id = pool[UnityEngine.Random.Range(0, pool.Count)];
            ids.Add(id);
            ids.Add(id);
        }

        for (int i = ids.Count - 1; i > 0; i--)
        {
            int j = UnityEngine.Random.Range(0, i + 1);
            (ids[i], ids[j]) = (ids[j], ids[i]);
        }

        return ids;
    }

    public static List<int> BuildIdsForLayer(int layerIndex, int totalLayerCount, int countPerLayer)
    {
        int topIndex = totalLayerCount - 1 - layerIndex;
        if (LayerOverridesByTopIndex.TryGetValue(topIndex, out int[] fixedIds))
        {
            if (fixedIds.Length != countPerLayer)
            {
                throw new ArgumentException(
                    $"Layer override length mismatch for topIndex={topIndex}: expected {countPerLayer}, got {fixedIds.Length}.");
            }

            return new List<int>(fixedIds);
        }

        return BuildLayerPairIds(countPerLayer);
    }
}
