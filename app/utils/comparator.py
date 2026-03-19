import difflib
from typing import List, Dict, Optional, Any

def get_structural_diff_report(old_structure: List[Dict], new_structure: List[Dict]) -> Dict:
    """
    Generates a comprehensive structural diff report including summary statistics.
    """
    diff = compare_structure(old_structure, new_structure)
    
    # Calculate summary statistics
    summary = {
        "total_added": len(diff["added"]),
        "total_removed": len(diff["removed"]),
        "total_modified": len(diff["modified"]),
        "has_changes": bool(diff["added"] or diff["removed"] or diff["modified"])
    }
    
    return {
        "summary": summary,
        "details": diff
    }

def compare_structure(old_struct: List[Dict], new_struct: List[Dict]) -> Dict:
    """
    Smarter comparison of hierarchical document structures.
    Uses SequenceMatcher to detect additions, deletions, and potential renames/moves.
    """
    diff = {
        "added": [],
        "removed": [],
        "modified": [],
        "moved": []
    }

    # Extract titles for sequence matching
    old_titles = [item.get("title") or f"Untitled_{i}" for i, item in enumerate(old_struct)]
    new_titles = [item.get("title") or f"Untitled_{i}" for i, item in enumerate(new_struct)]

    sm = difflib.SequenceMatcher(None, old_titles, new_titles)
    
    # We'll keep track of which old/new items are already accounted for
    matched_old = set()
    matched_new = set()

    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            # These are identical by title, check their contents (children/paragraphs)
            for k in range(i2 - i1):
                old_idx = i1 + k
                new_idx = j1 + k
                node_diff = _compare_nodes(old_struct[old_idx], new_struct[new_idx])
                if node_diff:
                    diff["modified"].append(node_diff)
                matched_old.add(old_idx)
                matched_new.add(new_idx)
        elif tag == 'replace':
            # Potential renames or completely different sections
            # For simplicity, if number of replaced items is same, we try to match them 1-to-1
            # In a more advanced version, we'd use fuzzy matching on titles or content
            pass # Handled below by checking unmatched
        elif tag == 'delete':
            # These were in old but not in new
            pass # Handled below
        elif tag == 'insert':
            # These are in new but not in old
            pass # Handled below

    # Handle remaining (unmatched) items to find renames, additions, and removals
    unmatched_old = [i for i in range(len(old_struct)) if i not in matched_old]
    unmatched_new = [j for j in range(len(new_struct)) if j not in matched_new]

    for j in unmatched_new:
        best_match = -1
        highest_ratio = 0.0
        new_node = new_struct[j]
        new_title = new_titles[j]

        for i in unmatched_old:
            old_node = old_struct[i]
            old_title = old_titles[i]
            
            # Check title similarity and type match
            if old_node.get("type") == new_node.get("type"):
                ratio = difflib.SequenceMatcher(None, old_title, new_title).ratio()
                if ratio > 0.6 and ratio > highest_ratio:
                    highest_ratio = ratio
                    best_match = i
        
        if best_match != -1:
            # It's a rename/modification
            old_node = old_struct[best_match]
            node_diff = _compare_nodes(old_node, new_node) or {"title": new_title, "changes": []}
            node_diff["old_title"] = old_node.get("title")
            node_diff["type"] = new_node.get("type")
            diff["modified"].append(node_diff)
            unmatched_old.remove(best_match)
        else:
            # It's a new addition
            diff["added"].append({
                "title": new_title,
                "type": new_node.get("type"),
                "position": j
            })

    # Anything left in unmatched_old is removed
    for i in unmatched_old:
        diff["removed"].append({
            "title": old_titles[i],
            "type": old_struct[i].get("type"),
            "position": i
        })

    return diff

def _compare_nodes(old_node: Dict, new_node: Dict) -> Optional[Dict]:
    """
    Compares internal state of two nodes (e.g., number of paragraphs, or sub-items).
    """
    changes = []
    node_diff = {
        "title": new_node.get("title"),
        "type": new_node.get("type"),
        "changes": changes
    }
    
    # 1. Compare type (unlikely to change if titles matched, but possible)
    if old_node.get("type") != new_node.get("type"):
        changes.append(f"Type changed from {old_node.get('type')} to {new_node.get('type')}")

    # 2. Compare paragraphs count (for Articles)
    old_p = old_node.get("paragraphs")
    new_p = new_node.get("paragraphs")
    if old_p is not None and new_p is not None and old_p != new_p:
        changes.append(f"Paragraphs count changed from {old_p} to {new_p}")

    # 3. Compare children recursively (for Chapters)
    old_children = old_node.get("children", [])
    new_children = new_node.get("children", [])
    
    if old_children or new_children:
        child_diff = compare_structure(old_children, new_children)
        if any(child_diff.values()):
            node_diff["child_changes"] = child_diff

    if changes or node_diff.get("child_changes"):
        return node_diff
    
    return None
