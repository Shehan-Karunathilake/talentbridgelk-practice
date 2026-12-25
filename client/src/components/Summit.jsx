import { useEffect, useRef } from "react";

// Small decorative landscape. The route and flag are drawn in the same
// coordinate space as the ridgelines, so they stay aligned at every size.
export default function Summit({ mirrored = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0,0,600,270);
    let seed = 61;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const shape = (points, fill) => {
      ctx.beginPath();
      points.forEach(([x,y]) => ctx.lineTo(x,y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const gradient = (y, top, bottom) => {
      const g = ctx.createLinearGradient(0,y,0,268);
      g.addColorStop(0,top);
      g.addColorStop(1,bottom);
      return g;
    };
    for (let i=0;i<110;i++) {
      const x=random()*600, y=random()*190, r=random();
      ctx.fillStyle = "rgba(210,196,255,"+(r*.65)+")";
      ctx.fillRect(x,y,r*1.6,r*1.6);
      if (i%17===0) shape([[x-4,y],[x-1,y-1],[x,y-6],[x+1,y-1],[x+4,y],[x+1,y+1],[x,y+6],[x-1,y+1]],"#c3b1ff");
    }
    shape([[0,221],[125,146],[177,162],[285,85],[337,133],[387,117],[494,161],[570,90],[600,122],[600,270],[0,270]], gradient(90,"#513586","#15102b"));
    shape([[0,247],[95,195],[159,204],[240,140],[278,155],[328,126],[366,133],[432,65],[526,149],[600,129],[600,270],[0,270]], gradient(65,"#9663f2","#1c103d"));
    shape([[432,65],[414,106],[450,147],[430,149],[474,218],[549,192]],gradient(65,"#5e3dab","#22134e"));
    shape([[432,65],[385,153],[324,183],[375,126]],gradient(65,"#c09bff","#33136c"));
    shape([[240,140],[213,192],[127,226]],"#50328a");
    shape([[0,257],[98,227],[156,212],[197,223],[275,190],[355,202],[485,137],[505,157],[549,131],[600,171],[600,270],[0,270]],gradient(130,"#462879","#110d26"));
    shape([[0,260],[185,242],[273,218],[300,230],[420,198],[494,209],[563,174],[600,186],[600,270],[0,270]],gradient(155,"#281a52","#0a0913"));
    if (mirrored) return;
    ctx.lineWidth=2;
    ctx.strokeStyle="#e6d6ff";
    ctx.beginPath();
    ctx.moveTo(432,66);
    ctx.lineTo(432,27);
    ctx.stroke();
    shape([[433,27],[473,38],[433,49]],"#d6bbff");
    ctx.setLineDash([3,6]);
    ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(18,247);
    ctx.bezierCurveTo(129,163,193,237,247,188);
    ctx.bezierCurveTo(289,147,314,183,359,145);
    ctx.bezierCurveTo(389,120,399,96,432,65);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [x,y] of [[111,209],[247,188],[359,145],[432,65]]) {
      ctx.beginPath();
      ctx.arc(x,y,5,0,Math.PI*2);
      ctx.fillStyle="#8652ee";
      ctx.shadowBlur=20;
      ctx.shadowColor="#e8d6ff";
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur=0;
    }
  }, [mirrored]);
  return <canvas aria-hidden="true" width="1200" height="540" ref={ref} className={mirrored ? "summit mirror" : "summit"} />;
}
