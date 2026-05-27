using UnityEngine;
using UnityEngine.EventSystems;
using System.Collections.Generic;

public class TileInputController : MonoBehaviour
{
    // 记录当前手指按住的那个 Tile
    private TileItem currentHoveredTile = null;
    private Vector2 currentPointerPosition;

    void Update()
    {
        if(GameLogic.Instance.isClapping){
            return;
        }

        // Prefer explicit touch handling on Luna/mobile runtimes.
        if (Input.touchCount > 0)
        {
            Touch touch = Input.GetTouch(0);
            currentPointerPosition = touch.position;

            if (touch.phase == TouchPhase.Began ||
                touch.phase == TouchPhase.Moved ||
                touch.phase == TouchPhase.Stationary)
            {
                HandleDrag(currentPointerPosition);
            }
            else if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
            {
                HandleRelease();
            }
            return;
        }

        // Fallback to mouse input for editor/desktop.
        if (Input.GetMouseButton(0)) 
        {
            currentPointerPosition = Input.mousePosition;
            HandleDrag(currentPointerPosition);
        }

        if (Input.GetMouseButtonUp(0))
        {
            HandleRelease();
        }
    }

    void HandleDrag(Vector2 pointerPosition)
    {
        if(GameLogic.Instance.getIsSpawning()){
            return;
        }
        TileItem hitTile = GetTileUnderInput(pointerPosition);

        EffectMgr.Instance.guideObj.SetActive(false);
        int activeLayer = GameLogic.Instance.currentLayer;
        bool layerLocked = activeLayer >= 0 && hitTile != null && hitTile.layer != activeLayer;
        if (hitTile == null || layerLocked)
        {
            if (currentHoveredTile != null)
            {
                currentHoveredTile.DoBack();
                currentHoveredTile = null;
            }
            return;
        }
    
        // 只有 currentLayer 的 tile 才会走到这里
        if (hitTile != currentHoveredTile)
        {
            if (currentHoveredTile != null && currentHoveredTile.spId!=hitTile.spId){ 
                currentHoveredTile.DoBack();}
            if(hitTile.isSelected){
                return;
            }
            hitTile.DoDown();
            currentHoveredTile = hitTile;
        }
    }

    void HandleRelease()
    {
        if (currentHoveredTile != null)
        {
            //currentHoveredTile.DoUp();
            // 如果松手时手指还在某个 Tile 上，触发点击逻辑
            currentHoveredTile.SetSelected(true);
            // 重置状态
            currentHoveredTile = null;
        }
    }

    // 核心方法：使用 UI 射线检测获取当前位置的 TileItem
    private TileItem GetTileUnderInput(Vector2 pointerPosition)
    {
        if (EventSystem.current != null)
        {
            PointerEventData pointerData = new PointerEventData(EventSystem.current);
            pointerData.position = pointerPosition;

            List<RaycastResult> results = new List<RaycastResult>();
            EventSystem.current.RaycastAll(pointerData, results);
            foreach (var result in results)
            {
                TileItem tile = result.gameObject.GetComponentInParent<TileItem>();
                if (tile != null)
                {
                    return tile;
                }
            }
        }

        // Luna fallback: manual RectTransform hit test without EventSystem raycast.
        return GetTileByRectHit(pointerPosition);
    }

    private TileItem GetTileByRectHit(Vector2 pointerPosition)
    {
        if (GameLogic.Instance == null || GameLogic.Instance.tiles == null)
        {
            return null;
        }

        TileItem best = null;
        int bestLayer = int.MinValue;
        int bestSibling = int.MinValue;

        for (int i = 0; i < GameLogic.Instance.tiles.Count; i++)
        {
            GameObject tileObject = GameLogic.Instance.tiles[i];
            if (tileObject == null || !tileObject.activeInHierarchy)
            {
                continue;
            }

            TileItem tile = tileObject.GetComponent<TileItem>();
            if (tile == null || tile.rectTransform == null)
            {
                continue;
            }

            if (!RectTransformUtility.RectangleContainsScreenPoint(tile.rectTransform, pointerPosition, null))
            {
                continue;
            }

            int sibling = tile.transform.GetSiblingIndex();
            if (best == null || tile.layer > bestLayer || (tile.layer == bestLayer && sibling > bestSibling))
            {
                best = tile;
                bestLayer = tile.layer;
                bestSibling = sibling;
            }
        }

        return best;
    }
}
