"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { IfcExtractedData, DbMaterialOption } from "../lib/ifcTypes";
import { extractIfcModelData } from "../lib/ifcExtraction";
import { Loader2, Upload, Box, RefreshCcw } from "lucide-react";

type IfcViewerProps = {
  materials: DbMaterialOption[];
  onModelParsed: (data: IfcExtractedData) => void;
  disabled?: boolean;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  windowAreaM2: number;
  shadingFactor?: number;
};

type ThreeBundle = {
  THREE: typeof import("three");
  OrbitControls: typeof import("three/examples/jsm/controls/OrbitControls.js").OrbitControls;
  IFCLoader: typeof import("web-ifc-three/IFCLoader").IFCLoader;
};

function disposeObject3D(
  object: import("three").Object3D,
  THREE: typeof import("three"),
): void {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) && !(child instanceof THREE.LineSegments)) {
      return;
    }
    child.geometry?.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      material?.dispose();
    }
  });
}

export default function IfcViewer({
  materials,
  onModelParsed,
  disabled = false,
  treatedFloorAreaM2,
  interiorVolumeM3,
  windowAreaM2,
  shadingFactor = 0,
}: IfcViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<import("three").Scene | null>(null);
  const cameraRef = useRef<import("three").PerspectiveCamera | null>(null);
  const rendererRef = useRef<import("three").WebGLRenderer | null>(null);
  const controlsRef = useRef<import("three/examples/jsm/controls/OrbitControls.js").OrbitControls | null>(null);
  const modelRef = useRef<import("three").Object3D | null>(null);
  const proceduralModelRef = useRef<import("three").Group | null>(null);
  const ifcLoaderRef = useRef<InstanceType<ThreeBundle["IFCLoader"]> | null>(null);
  const threeRef = useRef<ThreeBundle | null>(null);
  const frameRef = useRef<number | null>(null);
  const modelIdRef = useRef<number | null>(null);
  const isHoveringRef = useRef(false);
  const ifcLoadedRef = useRef(false);
  const louversGroupRef = useRef<import("three").Group | null>(null);
  const restCameraPosRef = useRef<import("three").Vector3 | null>(null);
  const hoverCameraPosRef = useRef<import("three").Vector3 | null>(null);
  const cameraBlendRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const clearProceduralModel = useCallback(() => {
    const scene = sceneRef.current;
    const THREE = threeRef.current?.THREE;
    const group = proceduralModelRef.current;
    if (!scene || !THREE || !group) {
      return;
    }
    disposeObject3D(group, THREE);
    scene.remove(group);
    proceduralModelRef.current = null;
    louversGroupRef.current = null;
  }, []);

  const clearLouvers = useCallback(() => {
    const THREE = threeRef.current?.THREE;
    const louversGroup = louversGroupRef.current;
    if (!THREE || !louversGroup) return;
    louversGroup.parent?.remove(louversGroup);
    disposeObject3D(louversGroup, THREE);
    louversGroupRef.current = null;

    // restore normal window emissive intensity
    const group = proceduralModelRef.current;
    if (group) {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material;
          if (!Array.isArray(mat) && mat instanceof THREE.MeshStandardMaterial && mat.color.getHex() === 0x22d3ee) {
            mat.emissiveIntensity = 0.85;
          }
        }
      });
    }
  }, []);

  const buildLouvers = useCallback(() => {
    const THREE = threeRef.current?.THREE;
    const group = proceduralModelRef.current;
    if (!THREE || !group) return;

    // dispose any existing louvers first
    if (louversGroupRef.current) {
      louversGroupRef.current.parent?.remove(louversGroupRef.current);
      disposeObject3D(louversGroupRef.current, THREE);
      louversGroupRef.current = null;
    }

    const h = interiorVolumeM3 / treatedFloorAreaM2 || 2.8;
    const side = Math.sqrt(treatedFloorAreaM2) || 10;
    const windowAreaPerFacade = windowAreaM2 / 4;
    const windowSpan = Math.sqrt(Math.max(windowAreaPerFacade, 0.25));
    const half = side / 2 + 0.02;

    const louverMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      metalness: 0.35,
      roughness: 0.65,
    });

    const louversGroup = new THREE.Group();
    const slatCount = 5;
    const slatH = 0.04;
    const slatD = 0.14;

    // Each facade: outward normal (nx, nz) and center position (px, pz)
    const facades = [
      { nx: 0, nz: 1, px: 0, pz: half, ry: 0 },
      { nx: 0, nz: -1, px: 0, pz: -half, ry: Math.PI },
      { nx: 1, nz: 0, px: half, pz: 0, ry: Math.PI / 2 },
      { nx: -1, nz: 0, px: -half, pz: 0, ry: -Math.PI / 2 },
    ];

    for (const facade of facades) {
      for (let i = 0; i < slatCount; i++) {
        const t = slatCount > 1 ? (i / (slatCount - 1)) - 0.5 : 0;
        const slatGeo = new THREE.BoxGeometry(windowSpan * 1.06, slatH, slatD);
        const slat = new THREE.Mesh(slatGeo, louverMat);
        slat.rotation.y = facade.ry;
        slat.position.set(
          facade.px + facade.nx * (slatD / 2),
          t * windowSpan,
          facade.pz + facade.nz * (slatD / 2),
        );
        louversGroup.add(slat);
      }
    }

    group.add(louversGroup);
    louversGroupRef.current = louversGroup;

    // dim window emissive to signal shading
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mat = child.material;
        if (!Array.isArray(mat) && mat instanceof THREE.MeshStandardMaterial && mat.color.getHex() === 0x22d3ee) {
          mat.emissiveIntensity = 0.25;
        }
      }
    });
  }, [interiorVolumeM3, treatedFloorAreaM2, windowAreaM2]);

  const buildProceduralShoebox = useCallback(() => {
    const scene = sceneRef.current;
    const THREE = threeRef.current?.THREE;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene || !THREE || !camera || !controls || ifcLoadedRef.current) {
      return;
    }

    clearProceduralModel();

    const h = interiorVolumeM3 / treatedFloorAreaM2 || 2.8;
    const side = Math.sqrt(treatedFloorAreaM2) || 10;
    const windowAreaPerFacade = windowAreaM2 / 4;
    const windowSpan = Math.sqrt(Math.max(windowAreaPerFacade, 0.25));

    const group = new THREE.Group();
    group.position.y = h / 2;

    const envelopeGeo = new THREE.BoxGeometry(side, h, side);
    const envelopeMat = new THREE.MeshStandardMaterial({
      color: 0x1a3a5c,
      transparent: true,
      opacity: 0.45,
      metalness: 0.15,
      roughness: 0.25,
    });
    const envelope = new THREE.Mesh(envelopeGeo, envelopeMat);
    group.add(envelope);

    const edgesGeo = new THREE.EdgesGeometry(envelopeGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    group.add(edges);

    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const windowGeo = new THREE.PlaneGeometry(windowSpan, windowSpan);
    const half = side / 2 + 0.02;
    const windowY = 0;

    const north = new THREE.Mesh(windowGeo, windowMat);
    north.position.set(0, windowY, half);
    group.add(north);

    const south = new THREE.Mesh(windowGeo, windowMat);
    south.position.set(0, windowY, -half);
    south.rotation.y = Math.PI;
    group.add(south);

    const east = new THREE.Mesh(windowGeo, windowMat);
    east.position.set(half, windowY, 0);
    east.rotation.y = Math.PI / 2;
    group.add(east);

    const west = new THREE.Mesh(windowGeo, windowMat);
    west.position.set(-half, windowY, 0);
    west.rotation.y = -Math.PI / 2;
    group.add(west);

    scene.add(group);
    proceduralModelRef.current = group;
    group.visible = true;

    const centerY = h / 2;
    const orbitDistance = Math.max(side, h) * 1.35;
    const restPos = new THREE.Vector3(
      orbitDistance * 0.85,
      centerY + orbitDistance * 0.55,
      orbitDistance * 0.85,
    );
    const hoverPos = new THREE.Vector3(
      orbitDistance * 0.45,
      centerY + orbitDistance * 0.35,
      orbitDistance * 0.45,
    );
    restCameraPosRef.current = restPos;
    hoverCameraPosRef.current = hoverPos;
    cameraBlendRef.current = 0;
    camera.position.copy(restPos);
    controls.target.set(0, centerY, 0);
    controls.update();
  }, [
    clearProceduralModel,
    interiorVolumeM3,
    treatedFloorAreaM2,
    windowAreaM2,
  ]);

  useEffect(() => {
    if (!ready || ifcLoadedRef.current) {
      return;
    }
    buildProceduralShoebox();
  }, [
    ready,
    treatedFloorAreaM2,
    interiorVolumeM3,
    windowAreaM2,
    fileName,
    buildProceduralShoebox,
  ]);

  useEffect(() => {
    if (!ready || ifcLoadedRef.current || !proceduralModelRef.current) return;
    if (shadingFactor > 50) {
      buildLouvers();
    } else {
      clearLouvers();
    }
  }, [ready, shadingFactor, treatedFloorAreaM2, interiorVolumeM3, windowAreaM2, buildLouvers, clearLouvers]);

  useEffect(() => {
    let cancelled = false;

    async function initViewer() {
      if (!canvasRef.current || !containerRef.current) {
        return;
      }

      const [{ Scene, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, Color, Vector3 }, { OrbitControls }, { IFCLoader }] =
        await Promise.all([
          import("three"),
          import("three/examples/jsm/controls/OrbitControls.js"),
          import("web-ifc-three/IFCLoader"),
        ]);

      if (cancelled) {
        return;
      }

      threeRef.current = { THREE: await import("three"), OrbitControls, IFCLoader };

      const scene = new Scene();
      scene.background = new Color(0x0d1520);

      const width = containerRef.current.clientWidth;
      const height = Math.max(containerRef.current.clientHeight, 320);
      const camera = new PerspectiveCamera(60, width / height, 0.1, 1000);
      camera.position.set(12, 10, 12);

      const renderer = new WebGLRenderer({
        canvas: canvasRef.current,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);

      const ambient = new AmbientLight(0xffffff, 0.65);
      const directional = new DirectionalLight(0xffffff, 0.85);
      directional.position.set(10, 20, 12);
      scene.add(ambient, directional);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = true;
      controls.target.set(0, 2, 0);

      restCameraPosRef.current = new Vector3().copy(camera.position);
      hoverCameraPosRef.current = new Vector3(7, 6, 7);

      const ifcLoader = new IFCLoader();
      if (typeof window !== "undefined") {
        const wasmPath = "/wasm/";
        const wasmUrl = `${window.location.origin}${wasmPath}web-ifc.wasm`;
        console.log("IFC WASM fetch URL:", wasmUrl);

        const head = await fetch(wasmUrl, { method: "HEAD" });
        if (!head.ok) {
          console.warn(`WASM probe failed (${head.status}): ${wasmUrl}`);
        }

        await ifcLoader.ifcManager.setWasmPath(wasmPath);
        (ifcLoader.ifcManager.ifcAPI as import("web-ifc").IfcAPI).SetWasmPath(
          wasmPath,
          true,
        );
        await ifcLoader.ifcManager.useWebWorkers(false);
      }
      await ifcLoader.ifcManager.applyWebIfcConfig({
        COORDINATE_TO_ORIGIN: true,
      });

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;
      controlsRef.current = controls;
      ifcLoaderRef.current = ifcLoader;

      const animate = () => {
        const procedural = proceduralModelRef.current;
        const restPos = restCameraPosRef.current;
        const hoverPos = hoverCameraPosRef.current;

        if (!ifcLoadedRef.current && procedural?.visible) {
          procedural.rotation.y += isHoveringRef.current ? 0.008 : 0.002;
        }

        if (!ifcLoadedRef.current && restPos && hoverPos) {
          const targetBlend = isHoveringRef.current ? 1 : 0;
          cameraBlendRef.current += (targetBlend - cameraBlendRef.current) * 0.06;
          camera.position.lerpVectors(restPos, hoverPos, cameraBlendRef.current);
        }

        controls.update();
        renderer.render(scene, camera);
        frameRef.current = requestAnimationFrame(animate);
      };
      animate();

      const handleResize = () => {
        if (!containerRef.current || !cameraRef.current || !rendererRef.current) {
          return;
        }
        const nextWidth = containerRef.current.clientWidth;
        const nextHeight = Math.max(containerRef.current.clientHeight, 320);
        cameraRef.current.aspect = nextWidth / nextHeight;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(nextWidth, nextHeight, false);
      };

      window.addEventListener("resize", handleResize);
      setReady(true);

      return () => {
        window.removeEventListener("resize", handleResize);
      };
    }

    const cleanupPromise = initViewer();

    return () => {
      cancelled = true;
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
      }

      void cleanupPromise.then((removeResize) => {
        removeResize?.();
      });

      const scene = sceneRef.current;
      const THREE = threeRef.current?.THREE;
      if (scene && THREE) {
        if (modelRef.current) {
          disposeObject3D(modelRef.current, THREE);
          scene.remove(modelRef.current);
          modelRef.current = null;
        }
        if (louversGroupRef.current) {
          disposeObject3D(louversGroupRef.current, THREE);
          louversGroupRef.current = null;
        }
        if (proceduralModelRef.current) {
          disposeObject3D(proceduralModelRef.current, THREE);
          scene.remove(proceduralModelRef.current);
          proceduralModelRef.current = null;
        }
        rendererRef.current?.dispose();
      }

      controlsRef.current?.dispose();
      void ifcLoaderRef.current?.ifcManager.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      ifcLoaderRef.current = null;
      threeRef.current = null;
      restCameraPosRef.current = null;
      hoverCameraPosRef.current = null;
    };
  }, []);

  const fitCameraToModel = useCallback((model: import("three").Object3D) => {
    const THREE = threeRef.current?.THREE;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!THREE || !camera || !controls) {
      return;
    }

    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) {
      return;
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const distance = maxDim * 1.8;

    camera.position.set(center.x + distance, center.y + distance * 0.6, center.z + distance);
    controls.target.copy(center);
    controls.update();
  }, []);

  const clearCurrentModel = useCallback(async () => {
    const scene = sceneRef.current;
    const THREE = threeRef.current?.THREE;
    const ifcLoader = ifcLoaderRef.current;

    if (scene && modelRef.current && THREE) {
      disposeObject3D(modelRef.current, THREE);
      scene.remove(modelRef.current);
      modelRef.current = null;
    }

    if (ifcLoader && modelIdRef.current != null) {
      ifcLoader.ifcManager.close(modelIdRef.current, scene ?? undefined);
      modelIdRef.current = null;
    }
  }, []);

  const loadIfcBuffer = useCallback(
    async (buffer: ArrayBuffer, name: string) => {
      if (!ready || !sceneRef.current || !ifcLoaderRef.current) {
        setError("3D viewer is still initializing. Try again in a moment.");
        return;
      }

      setLoading(true);
      setError(null);

      try {
        await clearCurrentModel();

        const ifcLoader = ifcLoaderRef.current;
        const model = await ifcLoader.parse(buffer);
        sceneRef.current.add(model);
        modelRef.current = model;
        modelIdRef.current = model.modelID;
        setFileName(name);

        ifcLoadedRef.current = true;
        if (proceduralModelRef.current) {
          proceduralModelRef.current.visible = false;
        }

        fitCameraToModel(model);

        const extracted = await extractIfcModelData(
          ifcLoader.ifcManager,
          model.modelID,
          materials,
          name,
        );
        onModelParsed(extracted);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to parse IFC model.",
        );
      } finally {
        setLoading(false);
      }
    },
    [clearCurrentModel, fitCameraToModel, materials, onModelParsed, ready],
  );

  const handleFile = useCallback(
    (file: File | null) => {
      if (!file || disabled || loading) {
        return;
      }
      if (!file.name.toLowerCase().endsWith(".ifc")) {
        setError("Please upload a .ifc file.");
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (!(reader.result instanceof ArrayBuffer)) {
          setError("Could not read IFC file.");
          return;
        }
        void loadIfcBuffer(reader.result, file.name);
      };
      reader.onerror = () => setError("Could not read IFC file.");
      reader.readAsArrayBuffer(file);
    },
    [disabled, loadIfcBuffer, loading],
  );

  const setHovering = useCallback((hovering: boolean) => {
    isHoveringRef.current = hovering;
  }, []);

  const modelActive = Boolean(fileName) || ready;
  const overlayVisible = dragOver || !modelActive;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          BIM Importer & Live 3D Viewer
        </h3>
        <div className="flex min-w-0 items-center gap-2">
          {fileName && (
            <span className="truncate text-[11px] text-slate-500 max-w-[12rem]">{fileName}</span>
          )}
          {modelActive && !disabled && (
            <label
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-600 bg-slate-900/80 px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-300 transition-colors hover:border-blue-500 hover:text-blue-300 ${
                loading || !ready ? "pointer-events-none opacity-50" : ""
              }`}
              title="Replace IFC model"
            >
              <RefreshCcw size={12} className="text-blue-400" />
              <span>Replace</span>
              <input
                type="file"
                accept=".ifc"
                className="sr-only"
                disabled={disabled || loading || !ready}
                onChange={(event) => {
                  handleFile(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className={`relative h-[360px] overflow-hidden rounded-lg border ${
          dragOver ? "border-blue-400 bg-blue-950/20" : "border-slate-700 bg-slate-950/70"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !loading) {
            setDragOver(true);
            setHovering(true);
          }
        }}
        onDragLeave={() => {
          setDragOver(false);
          setHovering(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          setHovering(false);
          if (disabled || loading) return;
          handleFile(event.dataTransfer.files?.[0] ?? null);
        }}
      >
        <canvas ref={canvasRef} className="h-full w-full block" />

        <label
          className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-2 bg-slate-950/55 text-slate-300 transition-opacity ${
            overlayVisible ? "opacity-100" : "pointer-events-none opacity-0"
          } ${disabled ? "pointer-events-none opacity-40" : ""}`}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled && !loading) {
              setHovering(true);
            }
          }}
          onDragLeave={() => setHovering(false)}
        >
          <Upload size={28} className="text-blue-400" />
          <span className="text-sm font-medium">Drop IFC file here or click to upload</span>
          <span className="text-xs text-slate-500">Extracts TFA, volume, windows & wall layers</span>
          <input
            type="file"
            accept=".ifc"
            className="hidden"
            disabled={disabled || loading || !ready}
            onChange={(event) => {
              handleFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>

        {(loading || !ready) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/50">
            <div className="flex items-center gap-2 text-sm text-slate-200">
              <Loader2 size={18} className="animate-spin text-blue-400" />
              {!ready ? "Initializing viewer…" : "Loading IFC model…"}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs text-red-400 bg-red-950/40 border border-red-800 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
        <Box size={12} />
        <span>Pan/zoom with mouse. Parsed values populate dashboard inputs automatically.</span>
      </div>
    </div>
  );
}
