using UnityEngine;
using UnityEditor;
using System.Collections.Generic;
using System.Linq;

public class HexMapEditorWindow : EditorWindow
{
    // Enums
    public enum LayoutMode
    {
        Rectangular,
        Diamond
    }

    // Map Data
    private HexMapData mapData;
    private GameObject hexParent;
    private Dictionary<Vector2Int, GameObject> spawnedHexes = new Dictionary<Vector2Int, GameObject>();

    // Grid State
    private bool[,] gridSelection;
    private HexDirection[,] gridDirections;
    private bool[,] gridHasDirection;
    private HexDirection currentBrushDirection = HexDirection.上;
    private bool currentBrushHasDirection = true;
    private bool showDirectionEdit = false;

    // Layout Settings
    private LayoutMode currentLayoutMode = LayoutMode.Rectangular;

    // Diamond Layout Settings
    private int diamondCenterCount = 7;
    private int diamondTotalColumns = 7;

    // Rectangular Layout Settings  
    private int rectangularWidth = 10;
    private int rectangularHeight = 10;

    // Constants
    private const float HEX_WIDTH = 2.0f;
    private const float HEX_HEIGHT = 1.732f;

    // GUI State
    private Vector2 scrollPosition;
    private bool needsRedraw = false;
    private static readonly string[] DirectionOptions = { "None", "上", "右上", "右下", "下", "左下", "左上" };
    private static readonly HexDirection[] RandomSolvableDirections =
    {
        HexDirection.右下,
        HexDirection.下,
        HexDirection.左下
    };

    [MenuItem("Tools/Hex Map Editor %g")]
    public static void ShowWindow()
    {
        GetWindow<HexMapEditorWindow>("Hex Map Editor");
    }

    private void OnEnable()
    {
        if (mapData != null)
        {
            InitializeGrid();
        }
    }

    private void OnGUI()
    {
        EditorGUILayout.LabelField("Hex Map Editor", EditorStyles.boldLabel);
        EditorGUILayout.Space();

        // Map Data
        EditorGUI.BeginChangeCheck();
        mapData = (HexMapData)EditorGUILayout.ObjectField("Map Data", mapData, typeof(HexMapData), false);
        if (EditorGUI.EndChangeCheck() && mapData != null)
        {
            InitializeGrid();
        }

        if (mapData == null)
        {
            EditorGUILayout.HelpBox("Please create or select a HexMapData asset", MessageType.Info);
            if (GUILayout.Button("Create New Map Data"))
            {
                CreateNewMapData();
            }
            return;
        }

        EditorGUILayout.Space();

        // Map Settings
        EditorGUILayout.LabelField("Map Settings", EditorStyles.boldLabel);
        mapData.hexPrefab = (GameObject)EditorGUILayout.ObjectField("Hex Prefab", mapData.hexPrefab, typeof(GameObject), false);
        mapData.emptyHexPrefab = (GameObject)EditorGUILayout.ObjectField("Empty Hex Prefab", mapData.emptyHexPrefab, typeof(GameObject), false);
        mapData.hexSize = EditorGUILayout.Slider("Hex Size", mapData.hexSize, 0.5f, 2f);

        EditorGUILayout.Space();

        // Layout Mode Selection
        EditorGUILayout.BeginVertical("box");
        EditorGUILayout.LabelField("Layout Mode", EditorStyles.boldLabel);

        EditorGUI.BeginChangeCheck();
        currentLayoutMode = (LayoutMode)EditorGUILayout.EnumPopup("Mode", currentLayoutMode);
        if (EditorGUI.EndChangeCheck())
        {
            UpdateMapDataFromCurrentMode();
            InitializeGrid();
        }

        EditorGUILayout.Space();

        // Mode-specific settings
        if (currentLayoutMode == LayoutMode.Diamond)
        {
            DrawDiamondSettings();
        }
        else
        {
            DrawRectangularSettings();
        }

        EditorGUILayout.EndVertical();

        EditorGUILayout.Space();

        // Direction Brush
        EditorGUILayout.LabelField("Brush Settings", EditorStyles.boldLabel);
        int brushDirectionIndex = ToDirectionPopupIndex(currentBrushHasDirection, currentBrushDirection);
        int newBrushDirectionIndex = EditorGUILayout.Popup("Direction", brushDirectionIndex, DirectionOptions);
        if (newBrushDirectionIndex != brushDirectionIndex)
        {
            FromDirectionPopupIndex(newBrushDirectionIndex, out currentBrushHasDirection, out currentBrushDirection);
        }
        showDirectionEdit = EditorGUILayout.Toggle("Show Direction Edit", showDirectionEdit);

        EditorGUILayout.Space();

        // Grid Editor
        EditorGUILayout.LabelField("Grid Editor", EditorStyles.boldLabel);
        DrawGridEditor();

        EditorGUILayout.Space();

        // Actions
        EditorGUILayout.LabelField("Actions", EditorStyles.boldLabel);
        EditorGUILayout.BeginHorizontal();

        if (GUILayout.Button("Clear Grid"))
        {
            ClearGrid();
        }

        if (GUILayout.Button("Fill All"))
        {
            FillGrid();
        }

        if (GUILayout.Button("Random Solvable"))
        {
            GenerateRandomSolvableGrid();
        }

        if (GUILayout.Button("Generate Map"))
        {
            GenerateMap();
        }

        EditorGUILayout.EndHorizontal();

        // Apply changes to ScriptableObject
        if (GUI.changed)
        {
            EditorUtility.SetDirty(mapData);
        }
    }

    private void DrawDiamondSettings()
    {
        EditorGUILayout.LabelField("Diamond Layout Settings", EditorStyles.miniBoldLabel);

        EditorGUI.BeginChangeCheck();
        int newCenterCount = EditorGUILayout.IntSlider("Center Column Count", diamondCenterCount, 3, 100);
        if (EditorGUI.EndChangeCheck())
        {
            diamondCenterCount = newCenterCount;
            UpdateMapDataFromCurrentMode();
            InitializeGrid();
        }

        EditorGUI.BeginChangeCheck();
        int newTotalColumns = EditorGUILayout.IntSlider("Total Columns", diamondTotalColumns, 3, 100);
        if (EditorGUI.EndChangeCheck())
        {
            diamondTotalColumns = newTotalColumns;
            // Ensure odd number for diamond layout
            if (diamondTotalColumns % 2 == 0)
            {
                diamondTotalColumns++;
            }
            UpdateMapDataFromCurrentMode();
            InitializeGrid();
        }

        EditorGUILayout.HelpBox($"Diamond Map: {diamondTotalColumns} columns × {diamondCenterCount} max height", MessageType.Info);
    }

    private void DrawRectangularSettings()
    {
        EditorGUILayout.LabelField("Rectangular Layout Settings", EditorStyles.miniBoldLabel);

        EditorGUI.BeginChangeCheck();
        int newWidth = EditorGUILayout.IntSlider("Map Width", rectangularWidth, 5, 20);
        if (EditorGUI.EndChangeCheck())
        {
            rectangularWidth = newWidth;
            UpdateMapDataFromCurrentMode();
            InitializeGrid();
        }

        EditorGUI.BeginChangeCheck();
        int newHeight = EditorGUILayout.IntSlider("Map Height", rectangularHeight, 5, 20);
        if (EditorGUI.EndChangeCheck())
        {
            rectangularHeight = newHeight;
            UpdateMapDataFromCurrentMode();
            InitializeGrid();
        }

        EditorGUILayout.HelpBox($"Rectangular Map: {rectangularWidth} × {rectangularHeight}", MessageType.Info);
    }

    private void UpdateMapDataFromCurrentMode()
    {
        if (mapData == null) return;

        if (currentLayoutMode == LayoutMode.Diamond)
        {
            mapData.useDiamondLayout = true;
            mapData.centerColumnHeight = diamondCenterCount;
            mapData.totalColumns = diamondTotalColumns;
            mapData.mapWidth = diamondTotalColumns;
            mapData.mapHeight = diamondCenterCount;
        }
        else
        {
            mapData.useDiamondLayout = false;
            mapData.mapWidth = rectangularWidth;
            mapData.mapHeight = rectangularHeight;
        }
    }

    private void CreateNewMapData()
    {
        string path = EditorUtility.SaveFilePanelInProject(
            "Save HexMapData",
            "NewHexMapData",
            "asset",
            "Please enter a file name to save the hex map data to"
        );

        if (path.Length != 0)
        {
            HexMapData newMapData = ScriptableObject.CreateInstance<HexMapData>();
            AssetDatabase.CreateAsset(newMapData, path);
            AssetDatabase.SaveAssets();
            mapData = newMapData;
            InitializeGrid();
        }
    }

    private void InitializeGrid()
    {
        if (mapData == null) return;

        if (mapData.useDiamondLayout)
        {
            currentLayoutMode = LayoutMode.Diamond;
            diamondCenterCount = mapData.centerColumnHeight;
            diamondTotalColumns = mapData.totalColumns;
        }
        else
        {
            currentLayoutMode = LayoutMode.Rectangular;
            rectangularWidth = mapData.mapWidth;
            rectangularHeight = mapData.mapHeight;
        }

        gridSelection = new bool[mapData.mapWidth, mapData.mapHeight];
        gridDirections = new HexDirection[mapData.mapWidth, mapData.mapHeight];
        gridHasDirection = new bool[mapData.mapWidth, mapData.mapHeight];

        // Initialize from existing tile data
        if (mapData.tiles != null)
        {
            foreach (var tile in mapData.tiles)
            {
                if (tile.gridPosition.x >= 0 && tile.gridPosition.x < mapData.mapWidth &&
                    tile.gridPosition.y >= 0 && tile.gridPosition.y < mapData.mapHeight)
                {
                    gridSelection[tile.gridPosition.x, tile.gridPosition.y] = true;
                    gridDirections[tile.gridPosition.x, tile.gridPosition.y] = tile.direction;
                    gridHasDirection[tile.gridPosition.x, tile.gridPosition.y] = tile.hasDirection;
                }
            }
        }
    }

    private void DrawGridEditor()
    {
        scrollPosition = EditorGUILayout.BeginScrollView(scrollPosition, GUILayout.Height(400));

        if (currentLayoutMode == LayoutMode.Diamond)
        {
            DrawDiamondGrid();
        }
        else
        {
            DrawRectangularGrid();
        }

        EditorGUILayout.EndScrollView();
    }

    private void DrawDiamondGrid()
    {
        if (gridSelection == null || gridDirections == null) return;

        int totalColumns = mapData.mapWidth;
        int centerColumnCount = mapData.mapHeight;
        float centerCol = (totalColumns - 1) / 2f;

        EditorGUILayout.BeginHorizontal();

        for (int col = 0; col < totalColumns; col++)
        {
            EditorGUILayout.BeginVertical();

            int distFromCenter = Mathf.RoundToInt(Mathf.Abs(col - centerCol));
            int hexCountInColumn = centerColumnCount - distFromCenter;

            if (hexCountInColumn > 0)
            {
                float emptySlots = (centerColumnCount - hexCountInColumn) / 2f;
                int topEmpty = Mathf.FloorToInt(emptySlots);

                // To reverse order, draw from high row to low, but keep top empty
                // First add top empty
                for (int i = 0; i < topEmpty; i++)
                {
                    GUILayout.Label("", GUILayout.Width(30), GUILayout.Height(30));
                }

                // Draw hexes from high to low actualRow
                for (int i = hexCountInColumn - 1; i >= 0; i--)
                {
                    int actualRow = topEmpty + i;

                    EditorGUI.BeginChangeCheck();
                    bool selected = GUILayout.Toggle(
                        gridSelection[col, actualRow],
                        "",
                        GUILayout.Width(30),
                        GUILayout.Height(30)
                    );

                    if (EditorGUI.EndChangeCheck())
                    {
                        gridSelection[col, actualRow] = selected;
                        UpdateMapDataTile(col, actualRow, selected);
                    }

                    if (showDirectionEdit && gridSelection[col, actualRow])
                    {
                        int popupIndex = ToDirectionPopupIndex(gridHasDirection[col, actualRow], gridDirections[col, actualRow]);
                        EditorGUI.BeginChangeCheck();
                        int newPopupIndex = EditorGUILayout.Popup(
                            popupIndex,
                            DirectionOptions,
                            GUILayout.Width(80)
                        );
                        if (EditorGUI.EndChangeCheck())
                        {
                            FromDirectionPopupIndex(newPopupIndex, out bool hasDirection, out HexDirection newDir);
                            gridHasDirection[col, actualRow] = hasDirection;
                            gridDirections[col, actualRow] = newDir;
                            UpdateTileDirection(col, actualRow, hasDirection, newDir);
                        }
                    }
                }
            }

            EditorGUILayout.EndVertical();
        }

        EditorGUILayout.EndHorizontal();
    }

    private void DrawRectangularGrid()
    {
        if (gridSelection == null || gridDirections == null) return;

        for (int y = mapData.mapHeight - 1; y >= 0; y--)
        {
            EditorGUILayout.BeginHorizontal();

            for (int x = 0; x < mapData.mapWidth; x++)
            {
                EditorGUI.BeginChangeCheck();
                bool selected = GUILayout.Toggle(
                    gridSelection[x, y],
                    "",
                    GUILayout.Width(30),
                    GUILayout.Height(30)
                );

                if (EditorGUI.EndChangeCheck())
                {
                    gridSelection[x, y] = selected;
                    UpdateMapDataTile(x, y, selected);
                }
            }

            EditorGUILayout.EndHorizontal();

            if (showDirectionEdit)
            {
                EditorGUILayout.BeginHorizontal();
                for (int x = 0; x < mapData.mapWidth; x++)
                {
                    if (gridSelection[x, y])
                    {
                        int popupIndex = ToDirectionPopupIndex(gridHasDirection[x, y], gridDirections[x, y]);
                        EditorGUI.BeginChangeCheck();
                        int newPopupIndex = EditorGUILayout.Popup(
                            popupIndex,
                            DirectionOptions,
                            GUILayout.Width(80)
                        );
                        if (EditorGUI.EndChangeCheck())
                        {
                            FromDirectionPopupIndex(newPopupIndex, out bool hasDirection, out HexDirection newDir);
                            gridHasDirection[x, y] = hasDirection;
                            gridDirections[x, y] = newDir;
                            UpdateTileDirection(x, y, hasDirection, newDir);
                        }
                    }
                    else
                    {
                        GUILayout.Label("", GUILayout.Width(80));
                    }
                }
                EditorGUILayout.EndHorizontal();
            }
        }
    }

    private void UpdateMapDataTile(int x, int y, bool selected)
    {
        if (mapData == null) return;

        if (mapData.tiles == null)
            mapData.tiles = new List<HexTileData>();

        HexTileData existingTile = mapData.tiles.Find(t => t.gridPosition.x == x && t.gridPosition.y == y);

        if (selected)
        {
            if (existingTile == null)
            {
                mapData.tiles.Add(new HexTileData(
                    new Vector2Int(x, y),
                    currentBrushDirection
                ));
                mapData.tiles[mapData.tiles.Count - 1].hasDirection = currentBrushHasDirection;
                gridDirections[x, y] = currentBrushDirection;
                gridHasDirection[x, y] = currentBrushHasDirection;
            }
        }
        else
        {
            if (existingTile != null)
            {
                mapData.tiles.Remove(existingTile);
                gridHasDirection[x, y] = false;
            }
        }
    }

    private void UpdateTileDirection(int x, int y, bool hasDirection, HexDirection direction)
    {
        if (mapData == null || mapData.tiles == null) return;

        HexTileData tile = mapData.tiles.Find(t => t.gridPosition.x == x && t.gridPosition.y == y);
        if (tile != null)
        {
            tile.hasDirection = hasDirection;
            tile.direction = direction;
        }
    }

    private static int ToDirectionPopupIndex(bool hasDirection, HexDirection direction)
    {
        return hasDirection ? ((int)direction + 1) : 0;
    }

    private static void FromDirectionPopupIndex(int popupIndex, out bool hasDirection, out HexDirection direction)
    {
        if (popupIndex <= 0)
        {
            hasDirection = false;
            direction = HexDirection.上;
            return;
        }

        hasDirection = true;
        direction = (HexDirection)(popupIndex - 1);
    }

    private void ClearGrid()
    {
        if (mapData == null) return;

        for (int x = 0; x < mapData.mapWidth; x++)
        {
            for (int y = 0; y < mapData.mapHeight; y++)
            {
                gridSelection[x, y] = false;
                gridHasDirection[x, y] = false;
            }
        }

        mapData.tiles.Clear();
        EditorUtility.SetDirty(mapData);
    }

    private void FillGrid()
    {
        if (mapData == null) return;

        mapData.tiles.Clear();

        if (currentLayoutMode == LayoutMode.Diamond)
        {
            int totalColumns = mapData.mapWidth;
            int centerColumnCount = mapData.mapHeight;
            float centerCol = (totalColumns - 1) / 2f;

            for (int col = 0; col < totalColumns; col++)
            {
                int distFromCenter = Mathf.RoundToInt(Mathf.Abs(col - centerCol));
                int hexCountInColumn = centerColumnCount - distFromCenter;

                if (hexCountInColumn > 0)
                {
                    int topEmpty = Mathf.FloorToInt((centerColumnCount - hexCountInColumn) / 2f);

                    for (int row = 0; row < hexCountInColumn; row++)
                    {
                        int actualRow = row + topEmpty;
                        gridSelection[col, actualRow] = true;
                        gridDirections[col, actualRow] = currentBrushDirection;
                        gridHasDirection[col, actualRow] = currentBrushHasDirection;
                        var tileData = new HexTileData(
                            new Vector2Int(col, actualRow),
                            currentBrushDirection
                        );
                        tileData.hasDirection = currentBrushHasDirection;
                        mapData.tiles.Add(tileData);
                    }
                }
            }
        }
        else
        {
            for (int x = 0; x < mapData.mapWidth; x++)
            {
                for (int y = 0; y < mapData.mapHeight; y++)
                {
                    gridSelection[x, y] = true;
                    gridDirections[x, y] = currentBrushDirection;
                    gridHasDirection[x, y] = currentBrushHasDirection;
                    var tileData = new HexTileData(
                        new Vector2Int(x, y),
                        currentBrushDirection
                    );
                    tileData.hasDirection = currentBrushHasDirection;
                    mapData.tiles.Add(tileData);
                }
            }
        }

        EditorUtility.SetDirty(mapData);
    }

    private void GenerateRandomSolvableGrid()
    {
        if (mapData == null) return;

        mapData.tiles.Clear();

        List<Vector2Int> validPositions = GetValidPositionsByLayout();
        HashSet<Vector2Int> validSet = new HashSet<Vector2Int>(validPositions);
        HashSet<Vector2Int> remaining = new HashSet<Vector2Int>(validPositions);
        Dictionary<Vector2Int, HexDirection> assignedDirections = new Dictionary<Vector2Int, HexDirection>();

        while (remaining.Count > 0)
        {
            List<(Vector2Int pos, HexDirection dir)> candidates = new List<(Vector2Int pos, HexDirection dir)>();

            foreach (var pos in remaining)
            {
                for (int i = 0; i < RandomSolvableDirections.Length; i++)
                {
                    HexDirection dir = RandomSolvableDirections[i];
                    if (CanRemoveInCurrentState(pos, dir, remaining, validSet))
                    {
                        candidates.Add((pos, dir));
                    }
                }
            }

            if (candidates.Count == 0)
            {
                EditorUtility.DisplayDialog("Error", "Failed to build a solvable layout. Please try again.", "OK");
                return;
            }

            var picked = candidates[Random.Range(0, candidates.Count)];
            assignedDirections[picked.pos] = picked.dir;
            remaining.Remove(picked.pos);
        }

        for (int x = 0; x < mapData.mapWidth; x++)
        {
            for (int y = 0; y < mapData.mapHeight; y++)
            {
                gridSelection[x, y] = false;
                gridHasDirection[x, y] = false;
            }
        }

        foreach (var pos in validPositions)
        {
            HexDirection dir = assignedDirections[pos];
            gridSelection[pos.x, pos.y] = true;
            gridHasDirection[pos.x, pos.y] = true;
            gridDirections[pos.x, pos.y] = dir;

            var tileData = new HexTileData(pos, dir);
            tileData.hasDirection = true;
            mapData.tiles.Add(tileData);
        }

        EditorUtility.SetDirty(mapData);
    }

    private List<Vector2Int> GetValidPositionsByLayout()
    {
        List<Vector2Int> positions = new List<Vector2Int>();

        if (currentLayoutMode == LayoutMode.Diamond)
        {
            int totalColumns = mapData.mapWidth;
            int centerColumnCount = mapData.mapHeight;
            float centerCol = (totalColumns - 1) / 2f;

            for (int col = 0; col < totalColumns; col++)
            {
                int distFromCenter = Mathf.RoundToInt(Mathf.Abs(col - centerCol));
                int hexCountInColumn = centerColumnCount - distFromCenter;
                if (hexCountInColumn <= 0) continue;

                int topEmpty = Mathf.FloorToInt((centerColumnCount - hexCountInColumn) / 2f);
                for (int row = 0; row < hexCountInColumn; row++)
                {
                    int actualRow = row + topEmpty;
                    positions.Add(new Vector2Int(col, actualRow));
                }
            }
        }
        else
        {
            for (int x = 0; x < mapData.mapWidth; x++)
            {
                for (int y = 0; y < mapData.mapHeight; y++)
                {
                    positions.Add(new Vector2Int(x, y));
                }
            }
        }

        return positions;
    }

    private bool CanRemoveInCurrentState(Vector2Int pos, HexDirection dir, HashSet<Vector2Int> remaining, HashSet<Vector2Int> validSet)
    {
        Vector2Int cursor = pos;

        while (true)
        {
            Vector2Int next = GetNextGridPosition(cursor, dir);
            if (!validSet.Contains(next))
            {
                return true;
            }

            if (remaining.Contains(next))
            {
                return false;
            }

            cursor = next;
        }
    }

    private Vector2Int GetNextGridPosition(Vector2Int pos, HexDirection dir)
    {
        bool currentOffset;
        if (mapData.useDiamondLayout)
        {
            int center = (mapData.mapWidth - 1) / 2;
            currentOffset = ((pos.x - center) & 1) != 0;
        }
        else
        {
            currentOffset = pos.x % 2 == 1;
        }

        Vector2Int[] neighborOffsets = currentOffset
            ? new Vector2Int[]
            {
                new Vector2Int(0, 1),
                new Vector2Int(1, 1),
                new Vector2Int(1, 0),
                new Vector2Int(0, -1),
                new Vector2Int(-1, 0),
                new Vector2Int(-1, 1)
            }
            : new Vector2Int[]
            {
                new Vector2Int(0, 1),
                new Vector2Int(1, 0),
                new Vector2Int(1, -1),
                new Vector2Int(0, -1),
                new Vector2Int(-1, -1),
                new Vector2Int(-1, 0)
            };

        return pos + neighborOffsets[(int)dir];
    }

    private void GenerateMap()
    {
        if (mapData == null)
        {
            EditorUtility.DisplayDialog("Error", "Please set map data first!", "OK");
            return;
        }

        bool hasDirectionTiles = mapData.tiles.Any(t => t.hasDirection);
        bool hasEmptyTiles = mapData.tiles.Any(t => !t.hasDirection);

        if (hasDirectionTiles && mapData.hexPrefab == null)
        {
            EditorUtility.DisplayDialog("Error", "Please set hex prefab first!", "OK");
            return;
        }
        if (hasEmptyTiles && mapData.emptyHexPrefab == null)
        {
            EditorUtility.DisplayDialog("Error", "Please set empty hex prefab first!", "OK");
            return;
        }

        // Find or create parent object
        hexParent = GameObject.Find("HexMap");
        if (hexParent == null)
        {
            hexParent = new GameObject("HexMap");
        }
        else
        {
            // Clear all children
            while (hexParent.transform.childCount > 0)
            {
                DestroyImmediate(hexParent.transform.GetChild(0).gameObject);
            }
        }

        spawnedHexes.Clear();

        // Generate hexes based on tile data (deterministic order by grid position)
        var orderedTiles = mapData.tiles
            .OrderBy(t => t.gridPosition.x)
            .ThenBy(t => t.gridPosition.y)
            .ToList();

        for (int i = 0; i < orderedTiles.Count; i++)
        {
            var tile = orderedTiles[i];
            Vector3 position = GetHexWorldPosition(tile.gridPosition.x, tile.gridPosition.y);
            GameObject prefabToSpawn = tile.hasDirection ? mapData.hexPrefab : mapData.emptyHexPrefab;
            GameObject hex = PrefabUtility.InstantiatePrefab(prefabToSpawn) as GameObject;
            hex.name = $"{tile.gridPosition.x}_{tile.gridPosition.y}";
            hex.transform.SetParent(hexParent.transform);
            hex.transform.position = position;
            hex.transform.SetSiblingIndex(i);

            HexItem hexItem = hex.GetComponent<HexItem>();
            if (hexItem == null)
            {
                hexItem = hex.AddComponent<HexItem>();
            }

            hexItem.gridPosition = new Vector2Int(tile.gridPosition.x, tile.gridPosition.y);
            hexItem.isComplete = !tile.hasDirection;

            if (tile.hasDirection)
            {
                hexItem.SetDirection(tile.direction);
                hexItem.colorIndex = Random.Range(0, 6);

                // 根据方向设置第一个子物体（箭头）的Y轴角度
                if (hex.transform.childCount > 0)
                {
                    Transform arrow = hex.transform.GetChild(0).GetChild(0).GetChild(0);
                    float[] dirAngles = { 180f, 240f, 300f, 0f, 60f, 120f };
                    Vector3 euler = arrow.localEulerAngles;
                    euler.y = dirAngles[(int)tile.direction];
                    arrow.localEulerAngles = euler;
                }
            }

            spawnedHexes[new Vector2Int(tile.gridPosition.x, tile.gridPosition.y)] = hex;
        }

        // Set up neighbors
        SetupNeighbors();
    }

    private Vector3 GetHexWorldPosition(int x, int y)
    {
        float hexX = x * HEX_WIDTH * mapData.hexSize * 0.75f;
        float hexZ = y * HEX_HEIGHT * mapData.hexSize;

        // Offset columns for hexagonal pattern
        if (mapData.useDiamondLayout)
        {
            int center = (mapData.mapWidth - 1) / 2;
            // 菱形模式：根据列与中心的相对位置判断偏移
            if (((x - center) & 1) != 0)
            {
                hexZ += HEX_HEIGHT * mapData.hexSize * 0.5f;
            }
        }
        else
        {
            // 矩形模式：奇数列有偏移
            if (x % 2 == 1)
            {
                hexZ += HEX_HEIGHT * mapData.hexSize * 0.5f;
            }
        }

        // 计算地图中心偏移，使整个地图中心对齐到(0,0,0)
        float centerOffsetX = 0f;
        float centerOffsetZ = 0f;

        if (mapData.useDiamondLayout)
        {
            // 菱形布局的中心
            centerOffsetX = (mapData.mapWidth - 1) * HEX_WIDTH * mapData.hexSize * 0.75f / 2f;
            centerOffsetZ = (mapData.mapHeight - 1) * HEX_HEIGHT * mapData.hexSize / 2f;
        }
        else
        {
            // 矩形布局的中心
            centerOffsetX = (mapData.mapWidth - 1) * HEX_WIDTH * mapData.hexSize * 0.75f / 2f;
            centerOffsetZ = (mapData.mapHeight - 1) * HEX_HEIGHT * mapData.hexSize / 2f;
            // 考虑奇数列的额外偏移
            centerOffsetZ += HEX_HEIGHT * mapData.hexSize * 0.25f;
        }

        return new Vector3(hexX - centerOffsetX, 0, hexZ - centerOffsetZ);
    }

    private void SetupNeighbors()
    {
        foreach (var kvp in spawnedHexes)
        {
            Vector2Int pos = kvp.Key;
            GameObject hex = kvp.Value;
            HexItem hexItem = hex.GetComponent<HexItem>();

            if (hexItem == null) continue;

            // 在菱形模式下，使用相对中心的奇偶性来判断偏移
            bool currentOffset;
            if (mapData.useDiamondLayout)
            {
                int center = (mapData.mapWidth - 1) / 2;
                // 菱形模式：根据列与中心的相对位置判断偏移
                currentOffset = ((pos.x - center) & 1) != 0;
            }
            else
            {
                currentOffset = pos.x % 2 == 1;
            }

            Vector2Int[] neighborOffsets;

            if (currentOffset)
            {
                // 当前列有偏移（向上偏移了半格）
                // 右边的列没有偏移
                neighborOffsets = new Vector2Int[]
                {
                    new Vector2Int(0, 1),   // [0] TopRight = 0
                    new Vector2Int(1, 1),   // [1] Right = 1 - 上一行
                    new Vector2Int(1, 0),   // [2] BottomRight = 2 - 同一行
                    new Vector2Int(0, -1),  // [3] BottomLeft = 3
                    new Vector2Int(-1, 0),  // [4] Left = 4 - 左边列同一行
                    new Vector2Int(-1, 1)   // [5] TopLeft = 5 - 左边列上一行
                };
            }
            else
            {
                // 当前列没有偏移
                // 右边的列有偏移（向上半格）
                neighborOffsets = new Vector2Int[]
                {
                    new Vector2Int(0, 1),   // [0] TopRight = 0
                    new Vector2Int(1, 0),   // [1] Right = 1 - 同一行
                    new Vector2Int(1, -1),  // [2] BottomRight = 2 - 下一行
                    new Vector2Int(0, -1),  // [3] BottomLeft = 3
                    new Vector2Int(-1, -1), // [4] Left = 4 - 左边列下一行
                    new Vector2Int(-1, 0)   // [5] TopLeft = 5 - 左边列同一行
                };
            }

            for (int i = 0; i < 6; i++)
            {
                Vector2Int neighborPos = pos + neighborOffsets[i];
                if (spawnedHexes.TryGetValue(neighborPos, out GameObject neighborHex))
                {
                    HexItem neighborItem = neighborHex.GetComponent<HexItem>();
                    if (neighborItem != null)
                    {
                        hexItem.SetNeighbor((HexDirection)i, neighborItem);
                    }
                }
            }
        }
    }
}