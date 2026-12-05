import * as THREE from 'three';

export class Enemy {
    constructor(scene) {
        this.scene = scene;
        
        // Create a box or cone for the enemy (using a red box here)
        const geometry = new THREE.BoxGeometry(0.8, 0.8, 0.8);
        const material = new THREE.MeshBasicMaterial({ color: 0xff5500 }); // Orange-red color
        
        this.mesh = new THREE.Mesh(geometry, material);

        // Spawn randomly along the X-axis at the top of the screen (y = 10)
        const randomX = (Math.random() - 0.5) * 10;
        this.mesh.position.set(randomX, 10, 0);

        scene.add(this.mesh);

        this.speed = 0.05; // Movement speed moving downwards
        this.isDead = false;
    }

    update() {
        // Move downwards towards the player
        this.mesh.position.y -= this.speed;

        // Mark as dead if it goes past the bottom of the screen
        if (this.mesh.position.y < -10) {
            this.isDead = true;
        }
    }

    destroy() {
        this.scene.remove(this.mesh);
    }
}