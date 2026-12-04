import { Injectable } from '@angular/core';

export interface ImageCaptcha {
  code: string;
  imageUrl: string;
}

@Injectable({
  providedIn: 'root'
})
export class CaptchaService {
  generateImageCaptcha(): ImageCaptcha {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';npm
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const canvas = document.createElement('canvas');
    canvas.width = 210;
    canvas.height = 58;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#172554');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = `rgba(148, 163, 184, ${Math.random() * 0.45})`;
        ctx.beginPath();
        ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const lineColors = ['#38bdf8', '#f59e0b', '#a855f7', '#34d399'];
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = lineColors[i % lineColors.length];
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.random() * 30, Math.random() * canvas.height);
        ctx.bezierCurveTo(
          canvas.width * 0.3, Math.random() * canvas.height,
          canvas.width * 0.7, Math.random() * canvas.height,
          canvas.width - Math.random() * 20, Math.random() * canvas.height
        );
        ctx.stroke();
      }

      const charColors = ['#fbbf24', '#38bdf8', '#f8fafc', '#a7f3d0', '#f472b6', '#fde047'];
      for (let i = 0; i < code.length; i++) {
        ctx.save();
        const x = 22 + i * 30;
        const y = 37 + (Math.random() * 8 - 4);
        const angle = (Math.random() - 0.5) * 0.42;
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.font = 'bold 26px "Courier New", monospace';
        ctx.fillStyle = charColors[i % charColors.length];
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 3;
        ctx.fillText(code[i], 0, 0);
        ctx.restore();
      }
    }

    return {
      code,
      imageUrl: canvas.toDataURL('image/png')
    };
  }
}
