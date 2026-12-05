import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Bullet } from './Bullet.js'; 

export class Player {
    constructor(scene, shipModelName = 'Ship01.glb') {
        this.scene = scene;
        this.bullets = [];

        this.mesh = new THREE.Group();
        this.mesh.position.set(0, 0, 0); 
        scene.add(this.mesh);

        const loader = new GLTFLoader();
        
        // ෆයිල් නමේ ස්පේස් (Spaces) තිබුණත් ප්‍රශ්නයක් නොවෙන්න encodeURI පාවිච්චි කර ඇත
        const modelUrl = encodeURI('/' + shipModelName);

        loader.load(
            modelUrl, 
            (gltf) => {
                const model = gltf.scene;
                
                // මොඩල් එක පේන්නේ නැත්නම් ප්‍රමාණය මෙතනින් වැඩි කරන්න (උදා: 2 හෝ 3)
                model.scale.set(1.5, 1.5, 1.5); 
                
                this.mesh.add(model);
            },
            undefined,
            (error) => {
                console.error('3D යානය ලෝඩ් වීමේ දෝෂයක්:', error);
            }
        );

        this.keys = { left: false, right: false, space: false };
        
        window.addEventListener('keydown', (e) => {
            if (e.code === 'ArrowLeft') this.keys.left = true;
            if (e.code === 'ArrowRight') this.keys.right = true;
            if (e.code === 'Space') this.keys.space = true;
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'ArrowLeft') this.keys.left = false;
            if (e.code === 'ArrowRight') this.keys.right = false;
            if (e.code === 'Space') this.keys.space = false;
        });

        this.speed = 0.12;
        this.fireRate = 0;
    }

    update() {
        if (this.keys.left && this.mesh.position.x > -8) {
            this.mesh.position.x -= this.speed;
        }
        if (this.keys.right && this.mesh.position.x < 8) {
            this.mesh.position.x += this.speed;
        }

        this.fireRate++;
        if (this.keys.space && this.fireRate > 12) {
            this.shoot();
            this.fireRate = 0;
        }

        for (let i = this.bullets.length - 1; i >= 0; i--) {
            this.bullets[i].update();
            if (this.bullets[i].isDead) {
                this.bullets[i].destroy();
                this.bullets.splice(i, 1);
            }
        }
    }

    shoot() {
        const bullet = new Bullet(this.scene, this.mesh.position.x, this.mesh.position.y);
        this.bullets.push(bullet);
    }
}