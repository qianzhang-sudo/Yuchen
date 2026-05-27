using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Serialization;

[Serializable]
public class HexTileData
{
    public Vector2Int gridPosition;
    public HexDirection direction;
    [FormerlySerializedAs("isActive")]
    public bool hasDirection = true;
    
    public HexTileData(Vector2Int pos, HexDirection dir)
    {
        gridPosition = pos;
        direction = dir;
    }
}

[CreateAssetMenu(fileName = "HexMapData", menuName = "HexAway/Map Data", order = 1)]
public class HexMapData : ScriptableObject
{
    [Header("Map Settings")]
    public int mapWidth = 10;
    public int mapHeight = 10;
    public float hexSize = 1f;
    
    [Header("Diamond Layout Settings")]
    public bool useDiamondLayout = false;
    public int centerColumnHeight = 8;
    public int totalColumns = 7;
    
    [Header("Hex Prefab")]
    public GameObject hexPrefab;
    public GameObject emptyHexPrefab;
    
    [Header("Tile Data")]
    public List<HexTileData> tiles = new List<HexTileData>();
    
    public void AddTile(Vector2Int position, HexDirection direction)
    {
        var existingTile = tiles.Find(t => t.gridPosition == position);
        if (existingTile != null)
        {
            existingTile.direction = direction;
        }
        else
        {
            tiles.Add(new HexTileData(position, direction));
        }
    }
    
    public void RemoveTile(Vector2Int position)
    {
        tiles.RemoveAll(t => t.gridPosition == position);
    }
    
    public HexTileData GetTile(Vector2Int position)
    {
        return tiles.Find(t => t.gridPosition == position);
    }
    
    public void ClearAllTiles()
    {
        tiles.Clear();
    }
}