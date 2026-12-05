import * as THREE from 'three';

export class Bullet {
    constructor(scene, startPosition) {
        this.scene = scene;
        
        // Create a small red sphere for the bullet
        const geometry = new THREE.SphereGeometry(0.15, 8, 8);
        const material = new THREE.MeshBasicMaterial({ color: 0xff0000 }); 
        this.mesh = new THREE.Mesh(geometry, material);

        // Set bullet to start at player's current position
        this.mesh.position.copy(startPosition);
        this.mesh.position.y += 1; // Move slightly ahead of the ship
        
        scene.add(this.mesh);

        this.speed = 0.4;
        this.isDead = false; // To check if bullet is off-screen
    }

    update() {
        // Move bullet forward
        this.mesh.position.y += this.speed;

        // Mark as dead if it goes too far off the screen (y > 15)
        if (this.mesh.position.y > 15) {
            this.isDead = true;
        }
    }

    destroy() {
        // Remove from the scene to save memory
        this.scene.remove(this.mesh);
    }
}