import React, { useEffect, useRef } from 'react';

export default function NodeCanvasBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let particles = [];
    const maxDistance = 150; // Increased line connection distance
    const mouse = { x: null, y: null, radius: 220 }; // Wider cursor interaction radius

    // Check prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const handleResize = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      initParticles();
    };

    const particleColors = [
      'rgba(14, 48, 97, 0.35)',   // Deep Indigo
      'rgba(14, 48, 97, 0.30)',   // Deep Indigo accent
      'rgba(254, 87, 42, 0.50)',  // Signal Orange (Glow dot)
      'rgba(6, 89, 100, 0.40)'    // Teal Green
    ];

    class Particle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 1.5; // 1.5 to 3.5px
        this.vx = prefersReducedMotion ? 0 : (Math.random() - 0.5) * 0.6;
        this.vy = prefersReducedMotion ? 0 : (Math.random() - 0.5) * 0.6;
        this.color = particleColors[Math.floor(Math.random() * particleColors.length)];
      }

      update(step) {
        if (!prefersReducedMotion) {
          this.x += this.vx * step;
          this.y += this.vy * step;

          if (this.x < 0 || this.x > canvas.width) this.vx = -this.vx;
          if (this.y < 0 || this.y > canvas.height) this.vy = -this.vy;
        }
      }

      draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
      }
    }

    const initParticles = () => {
      particles = [];
      const count = Math.min(Math.floor((canvas.width * canvas.height) / 14000), 110);
      for (let i = 0; i < count; i++) {
        particles.push(new Particle());
      }
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    const handleMouseLeave = () => {
      mouse.x = null;
      mouse.y = null;
    };

    const drawLines = () => {
      for (let i = 0; i < particles.length; i++) {
        // Line to mouse (vibrant Signal Orange vector stream)
        if (mouse.x !== null && mouse.y !== null) {
          const dx = particles[i].x - mouse.x;
          const dy = particles[i].y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < mouse.radius) {
            const alpha = (1 - dist / mouse.radius) * 0.65;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = `rgba(254, 87, 42, ${alpha})`;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }

        // Line to other particles
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq < maxDistance * maxDistance) {
            const alpha = (1 - Math.sqrt(distanceSq) / maxDistance) * 0.28;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(14, 48, 97, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      }
    };

    // The slow background network can update less frequently than the
    // foreground snow. Keep its movement independent of the display refresh rate.
    let lastDraw = 0;
    const animate = (now) => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsed = now - lastDraw;
      if (elapsed < 1000 / 30 - 1) return;
      lastDraw = now;
      const step = Math.min(elapsed, 100) * .06;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.update(step);
        p.draw();
      });
      drawLines();
    };

    // Attach listeners
    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);

    // Initial setup
    handleResize();
    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none block z-0"
    />
  );
}
