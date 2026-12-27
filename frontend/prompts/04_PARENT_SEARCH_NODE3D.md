# Task: Implement a function called `firstValidParent()` for src/game/core/Node3D.ts

1. Currently, Node3D doesn't implement a separate function to search for the first valid parent to assign its `object: Three.Object3D` to:
```ts
protected override onParentChanged(): void {
    // Loop through to find first valid parent
    // Cover situation:
    // Parent hierarchy:
    // World (Node) -> Environment (Node3D) -> Node3D
    // World (Node) -> Node3D, Environment (Node3D)
    // => Error: Class Node doesn't have object: THREE.Object3D

    let parent = this.parent
    while (parent && !(parent instanceof Node3D || parent instanceof World)) {
      parent = parent.parent
    }
  
    if (parent instanceof Node3D) {
      parent.object.add(this.object)
      return
    }

    if (parent instanceof World) {
      parent.scene.add(this.object)
      return
    }

    if (!parent) {
      this.object.removeFromParent()
      return 
    }

  }
```

2. The function implementation will be similar to what is inside `onParentChanged()`:
- Continuously go up until the ancestor is of class `Node3D` or `World` (formerly `SceneTree`)
- Return the ancestor back, which can be either `Node3D`, `World` or `null`

3. The function will take 1 `boolean` parameter: `returnIf`.
- The parameter can be either `Node3D`, `World`, `null`, or `undefined`. 
- If the parameter is undefined, it will search for the first `Node3D`, `World` or `null`.
- If the parameter is either `Node3D`, `World` or `null`, it will only return once the ancestor is of the selected class.
- However, if a valid ancestor is not found, the function will return a `null` ancestor.

4. `onParentChanged` will use `firstValidParent(undefined)` to find valid parent, replacing the following piece of code:
```ts
let parent = this.parent
    while (parent && !(parent instanceof Node3D || parent instanceof World)) {
      parent = parent.parent
    }
```

5. You have permission to edit `src/game/core/Node3D.ts`, add 1 new function `firstValidParent` and edit function `onParentChanged`. You do not have permission to edit any other file and any other function inside this file.