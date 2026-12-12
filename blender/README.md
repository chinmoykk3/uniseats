# UniSeats Blender Cycles Baking Pipeline

UniSeats supports loading **Draco-compressed `.glb` stadium models with baked Cycles lighting**, allowing photorealistic global illumination, shadows, and ambient occlusion to run at **60 FPS** in WebGL.

## 1. Install Blender (Windows)
If Blender is not installed yet:
```powershell
winget install BlenderFoundation.Blender
```

## 2. Generate & Bake Narendra Modi Stadium (Motera)
Run the generator & Cycles baker script in headless mode from the repository root:

```powershell
# Standard 2K bake (fast test)
blender -b -P blender/build_motera_baked.py

# Ultra 4K high-sample bake
blender -b -P blender/build_motera_baked.py -- --ultra
```

This automatically outputs:
`public/models/narendra-modi-ahmedabad.glb`

## 3. Load in UniSeats
- **Automatic:** Any `.glb` saved at `public/models/<stadium-id>.glb` (e.g. `public/models/narendra-modi-ahmedabad.glb`) loads automatically when you open that stadium in UniSeats.
- **Instant Local Test:** Click the **`.glb`** button in the top-right bar of UniSeats to load any baked `.glb` file directly from your computer while keeping interactive section pins, the 2D Bowl Radar, seat picking, and checkout active.
