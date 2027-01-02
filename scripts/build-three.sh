#!/usr/bin/env bash
# Makes site/party/three.js: three.js (MIT licence) with only the parts The House Always Moves uses.
#   bash scripts/build-three.sh SOME_EMPTY_FOLDER
# It needs npm and the internet. To use another part of three.js, add its name below and run this again.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "${1:?Give an empty folder to work in}"
npm init -y > /dev/null
npm i three@0.188.0 esbuild@0.28.2 --silent
cat > entry.js << 'EOF'
export { ACESFilmicToneMapping, AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, Group, Euler, HalfFloatType, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Points, RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, ShapeUtils, Skeleton, SkinnedMesh, Sphere, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from "three";
EOF
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=none --outfile=three.js \
  --banner:js="/*! three.js r188, only the parts this game uses. The MIT License. Copyright 2010-2026 three.js authors. https://github.com/mrdoob/three.js/blob/dev/LICENSE */"
cp three.js "$here/site/party/three.js"
cp node_modules/three/LICENSE "$here/site/party/three-LICENSE.txt"
