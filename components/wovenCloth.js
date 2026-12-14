/**
 * Woven-cloth banner for the first-visit splash: the front page printed on cloth, blowing in the wind.
 * Uses the same npm `three` the flyover loads, so the browser fetches Three.js once.
 * Returns a cleanup function.
 */
export function startCloth(canvas, THREE) {
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

    // Generate Woven Texture
    function makeClothTexture() {
        const W = 1280, H = 800;
        const c = document.createElement('canvas'); 
        c.width = W; 
        c.height = H;
        const x = c.getContext('2d');
        
        // Newsprint front page
        const g = x.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#f1ead9');
        g.addColorStop(0.5, '#ebe2cd');
        g.addColorStop(1, '#e3d8bf');
        x.fillStyle = g;
        x.fillRect(0, 0, W, H);

        const INK = '#0e0e0c', RED = '#b3202a';
        const SERIF = 'Georgia, "Times New Roman", serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';

        // Masthead
        x.fillStyle = INK; x.fillRect(48, 38, W-96, 4); x.fillRect(48, 46, W-96, 1.5);
        x.font = 'bold 124px ' + SERIF;
        x.fillText('THE PR GAZETTE', W/2, 118);
        x.font = 'italic 17px ' + SERIF;
        x.fillText('Independent  \u00b7  Opinionated  \u00b7  Occasionally Correct', W/2, 188);
        x.fillStyle = RED; x.fillRect(48, 210, W-96, 4);
        x.fillStyle = INK; x.fillRect(48, 217, W-96, 1.5);

        // Dateline
        x.font = '600 15px ' + SERIF;
        x.textAlign = 'left';  x.fillText('VOL. PR  \u00b7  NO. 1', 52, 240);
        x.textAlign = 'center'; x.fillText('CHENNAI EDITION', W/2, 240);
        x.textAlign = 'right'; x.fillText('THE FIRST EDITION', W-52, 240);
        x.fillStyle = INK; x.fillRect(48, 256, W-96, 2);

        // Faux text lines (deterministic)
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        function lines(lx, ly, lw, n) {
            x.fillStyle = 'rgba(14,14,12,0.5)';
            for (let i = 0; i < n; i++) {
                const w = i === n - 1 ? lw * (0.35 + rnd() * 0.3) : lw * (0.9 + rnd() * 0.1);
                x.fillRect(lx, ly + i * 13, w, 4.5);
            }
        }

        const C1 = 52, C2 = 452, C3 = 884, CW1 = 360, CW2 = 392, CW3 = 344;
        // Column rules
        x.fillStyle = 'rgba(14,14,12,0.35)';
        x.fillRect(432, 276, 1.5, 440); x.fillRect(864, 276, 1.5, 440);

        // Left: index
        x.textAlign = 'left';
        x.fillStyle = RED; x.font = '700 14px ' + SERIF;
        x.fillText("TODAY'S INDEX", C1, 290);
        x.fillRect(C1, 303, CW1, 1.5);
        x.fillStyle = INK; x.font = '15px ' + SERIF;
        ['Op-Ed: A Person, Not a Resume','Tech Desk: The Stack Report','Career Beat: Seven+ Years','Lab Report: Self-Hosting','Photo Desk: Patterns & Doors','Books: This Week\u2019s Reads'].forEach((t, i) => {
            x.fillText(t, C1, 328 + i * 27);
        });
        lines(C1, 508, CW1, 9);

        // Centre: lead story
        x.fillStyle = INK; x.font = 'bold 37px ' + SERIF;
        x.fillText('Reliable Systems,', C2, 322);
        x.fillText('Calmer Teams, and', C2, 368);
        x.fillText('Curious Detours.', C2, 414);
        x.font = 'italic 16px ' + SERIF; x.fillStyle = 'rgba(14,14,12,0.8)';
        x.fillText('Seven years in FinTech, and still asking why.', C2, 462);
        x.fillStyle = INK; x.fillRect(C2, 484, CW2, 1.5);
        lines(C2, 502, CW2, 14);

        // Right: portrait box
        x.fillStyle = '#6f5a43'; x.fillRect(C3, 280, CW3, 270);
        const pg = x.createLinearGradient(C3, 280, C3, 550);
        pg.addColorStop(0, 'rgba(255,240,210,0.25)'); pg.addColorStop(1, 'rgba(20,10,5,0.55)');
        x.fillStyle = pg; x.fillRect(C3, 280, CW3, 270);
        x.fillStyle = 'rgba(20,10,5,0.55)';
        x.beginPath(); x.arc(C3 + CW3/2, 394, 46, 0, Math.PI*2); x.fill();
        x.beginPath(); x.ellipse(C3 + CW3/2, 520, 96, 78, 0, Math.PI, 0); x.fill();
        x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(C3, 280, CW3, 270);
        x.fillStyle = 'rgba(14,14,12,0.75)'; x.font = 'italic 13px ' + SERIF;
        x.fillText('Chennai \u00b7 The Editor-in-Chief', C3, 570);
        lines(C3, 594, CW3, 9);

        // Foot
        x.fillStyle = INK; x.fillRect(48, 736, W-96, 2); x.fillRect(48, 742, W-96, 1.5);

        // Weave overlay (Thread grid)
        x.globalAlpha = 1;
        for(let yy=0; yy<H; yy+=3){
            x.strokeStyle = 'rgba(60,30,20,0.05)'; 
            x.lineWidth = 1;
            x.beginPath(); x.moveTo(0,yy+.5); x.lineTo(W,yy+.5); x.stroke();
        }
        for(let xx=0; xx<W; xx+=3){
            x.strokeStyle = 'rgba(255,250,235,0.06)'; 
            x.lineWidth = 1;
            x.beginPath(); x.moveTo(xx+.5,0); x.lineTo(xx+.5,H); x.stroke();
        }

        // Fabric Slub Noise
        const id = x.getImageData(0, 0, W, H), d = id.data;
        for(let i=0; i<d.length; i+=4){
            const n = (Math.random()*2-1)*10;
            d[i]+=n; d[i+1]+=n; d[i+2]+=n;
        }
        x.putImageData(id, 0, 0);

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4; 
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    // Scene Setup
    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    let camera;

    const BW = 4.4, BH = 2.75; 
    const GX = 40, GY = 26;
    const geo = new THREE.PlaneGeometry(BW, BH, GX, GY);
    const mat = new THREE.MeshPhongMaterial({
        map: makeClothTexture(), 
        side: THREE.DoubleSide,
        shininess: 6, 
        specular: 0x2a1410, 
        color: 0xffffff
    });
    const mesh = new THREE.Mesh(geo, mat); 
    scene.add(mesh);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffe9d0, 0.62));
    const key = new THREE.DirectionalLight(0xfff0dc, 1.15); 
    key.position.set(-3, 3.5, 3.2); 
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xb02330, 0.42); 
    rim.position.set(3, -1.5, 2.0); 
    scene.add(rim);

    // Verlet Physics Data
    const pos = geo.attributes.position;
    const N = (GX + 1) * (GY + 1);
    const cur = new Float32Array(N * 3), prev = new Float32Array(N * 3), rest = new Float32Array(N * 3);
    const pinned = new Uint8Array(N);
    
    for(let i=0; i<N; i++){
        const ax = pos.getX(i), ay = pos.getY(i), az = 0;
        cur[i*3] = prev[i*3] = rest[i*3] = ax;
        cur[i*3+1] = prev[i*3+1] = rest[i*3+1] = ay;
        cur[i*3+2] = prev[i*3+2] = rest[i*3+2] = az;
    }
    
    for(let ix=0; ix<=GX; ix++){ pinned[ix] = 1; }
    const idx = (ix, iy) => ix + iy * (GX + 1);

    const restH = BW / GX, restV = BH / GY;
    const GRAV = -3.1, DAMP = 0.985, DT = 0.016;

    function wind(ix, iy, t) {
        const cx = ix / GX, cy = iy / GY;
        const travel = t * 1.7 - cy * 4.2;
        const gust = 0.6 + 0.42 * Math.sin(t * 0.6) + 0.18 * Math.sin(t * 1.9 + 1.3);
        const amp = 4.3 * cy;
        const fz = (Math.sin(travel + cx * 3.3) + 0.5 * Math.sin(travel * 1.7 + cx * 6.0)) * amp * gust;
        const fx = Math.sin(t * 0.9 + cy * 2.2) * 0.6 * cy;
        const fy = -0.4 * cy;
        return [fx, fy, fz];
    }

    function step(t) {
        for(let iy=0; iy<=GY; iy++){
            for(let ix=0; ix<=GX; ix++){
                const i = idx(ix, iy);
                if(pinned[i]) continue;
                const [fx, fy, fz] = wind(ix, iy, t);
                for(let k=0; k<3; k++){
                    const j = i * 3 + k;
                    const a = (k===0 ? fx : k===1 ? (fy+GRAV) : fz);
                    const v = (cur[j] - prev[j]) * DAMP;
                    prev[j] = cur[j];
                    cur[j] = cur[j] + v + a * DT * DT;
                }
            }
        }
        
        for(let it=0; it<3; it++){
            for(let iy=0; iy<=GY; iy++){
                for(let ix=0; ix<GX; ix++){ solve(idx(ix,iy), idx(ix+1,iy), restH); }
            }
            for(let iy=0; iy<GY; iy++){
                for(let ix=0; ix<=GX; ix++){ solve(idx(ix,iy), idx(ix,iy+1), restV); }
            }
        }
        
        for(let ix=0; ix<=GX; ix++){
            const i = ix;
            cur[i*3] = rest[i*3]; cur[i*3+1] = rest[i*3+1]; cur[i*3+2] = rest[i*3+2];
            prev[i*3] = rest[i*3]; prev[i*3+1] = rest[i*3+1]; prev[i*3+2] = rest[i*3+2];
        }
    }

    function solve(a, b, rl) {
        const ax = cur[a*3], ay = cur[a*3+1], az = cur[a*3+2];
        const bx = cur[b*3], by = cur[b*3+1], bz = cur[b*3+2];
        let dx = bx - ax, dy = by - ay, dz = bz - az;
        const d = Math.sqrt(dx*dx + dy*dy + dz*dz) || 1e-6;
        const diff = (d - rl) / d * 0.5;
        dx *= diff; dy *= diff; dz *= diff;
        
        const pa = pinned[a], pb = pinned[b];
        if(!pa && !pb){ 
            cur[a*3]+=dx; cur[a*3+1]+=dy; cur[a*3+2]+=dz; 
            cur[b*3]-=dx; cur[b*3+1]-=dy; cur[b*3+2]-=dz; 
        }
        else if(pa && !pb){ cur[b*3]-=dx*2; cur[b*3+1]-=dy*2; cur[b*3+2]-=dz*2; }
        else if(!pa && pb){ cur[a*3]+=dx*2; cur[a*3+1]+=dy*2; cur[a*3+2]+=dz*2; }
    }

    function commit() {
        for(let i=0; i<N; i++){ pos.setXYZ(i, cur[i*3], cur[i*3+1], cur[i*3+2]); }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
    }

    function fit() {
        const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
        renderer.setSize(w, h, false);
        const aspect = w / h;
        camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
        const vFit = (BH/2) / Math.tan(42 * Math.PI / 360);
        const hFit = (BW/2) / Math.tan(42 * Math.PI / 360) / aspect;
        camera.position.set(0, 0.05, Math.max(vFit, hFit) * 1.0 + 0.1);
        camera.lookAt(0, 0, 0);
    }

    const ro = new ResizeObserver(() => { fit(); if (!running) renderer.render(scene, camera); });
    ro.observe(canvas);
    fit();

    let running = false, raf = 0, t = 0;
    function loop() {
        if(!running) return;
        t += DT;
        step(t);
        commit();
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
    }

    function start() { if(running)return; running=true; raf=requestAnimationFrame(loop); }
    function stop() { running=false; cancelAnimationFrame(raf); }
    const onVis = () => document.hidden ? stop() : start();

    if(reduce) {
        for(let s=0; s<220; s++) step(s*DT);
        commit();
        renderer.render(scene, camera);
    } else {
        for(let s=0; s<40; s++) step(s*DT);
        t = 40 * DT;
        start();
        document.addEventListener('visibilitychange', onVis);
    }

    return () => {
        stop();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        geo.dispose();
        mat.map.dispose();
        mat.dispose();
        renderer.dispose();
    };
}
