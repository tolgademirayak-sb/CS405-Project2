"""Regenerate the project image assets using NumPy, SciPy and Pillow."""
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image, ImageDraw
from pathlib import Path
D=Path(__file__).resolve().parents[1] / 'assets';rng=np.random.default_rng(405)
def noise(h,w,sy,sx):
    a=rng.random((sy,sx)); y,x=np.indices((h,w),dtype=float)
    return map_coordinates(a,[y*sy/h,x*sx/w],order=3,mode='grid-wrap')
def save(name,a):
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(D/name)
h,w=512,1024
y,x=np.indices((h,w));u=x/w;v=y/h
# Blend periodic terrain at several scales and carve circular depressions.
terrain = sum(amplitude * noise(h,w,n,2*n) for amplitude,n in
              [(0.45,6),(0.26,15),(0.14,34),(0.09,80),(0.06,200)])
for i in range(160):
    cx,cy = rng.uniform(0,w),rng.uniform(0,h)
    radius = rng.uniform(3,28)
    rows = slice(max(0,int(cy-2*radius)),min(h,int(cy+2*radius)+1))
    dx = (x[rows]-cx+w/2)%w-w/2
    distance = np.hypot(dx,y[rows]-cy)/radius
    terrain[rows] += .095*np.exp(-((distance-1)/.14)**2)-.13*np.exp(-(distance/.77)**4)
palette = np.array([[41,17,23],[98,35,28],[167,58,32],[211,94,55],[233,155,97],[242,207,157]])
planet = np.stack([np.interp(terrain,np.linspace(.19,.83,6),channel) for channel in palette.T],axis=-1)
save('ironfoot.jpg',planet)
h,w=1280,2560;y,x=np.indices((h,w));u=x/w;v=y/h
cloud=noise(h,w,8,16)*.62+noise(h,w,32,64)*.26+noise(h,w,96,192)*.12
band=np.exp(-((v-.50-.145*np.sin(2*np.pi*u+.6))/.12)**2)
intensity=np.maximum(0,cloud-.20)**2*band
sky=np.tile(np.array([4.,8.,21.]),(h,w,1))+intensity[:,:,None]*np.array([48,68,129])
sky+=np.maximum(0,noise(h,w,8,12)-.5)[:,:,None]*band[:,:,None]*np.array([52,21,12])
for k in range(16400):
    xx,yy=rng.integers(w),rng.integers(h);lum=rng.uniform(48,192)
    sky[yy,xx]+=lum*rng.uniform(.77,1.1,3)
    if k%53==0:
        for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:sky[(yy+dy)%h,(xx+dx)%w]+=lum*.35
save('sky.png',sky)
h=w=256;y,x=np.indices((h,w))
field=noise(h,w,8,8)*.37+noise(h,w,24,24)*.23+noise(h,w,66,66)*.13+rng.random((h,w))*.05
for i in range(30):
    cx,cy=rng.random(2)*w; radius=rng.uniform(4,20);dx=(x-cx+w/2)%w-w/2;dy=(y-cy+h/2)%h-h/2;dist=np.hypot(dx,dy)/radius
    field+=.10*np.exp(-((dist-.86)/.20)**2)-.20*np.exp(-(dist/.70)**2)
save('basalt.jpg',np.array([49,48,47])+field[:,:,None]*np.array([177,168,155]))
save('basalt-height.png',field.clip(0,1)*255)
im=Image.new('RGB',(256,256),'#c1c8c4');d=ImageDraw.Draw(im)
for i in range(4):
 for j in range(4):
    xx=i*64;yy=j*64;d.rectangle((xx,yy,xx+63,yy+63),fill=tuple(int(t) for t in np.array([220,230,243])+rng.integers(-12,13)),outline='#626e75',width=2)
    for xx1 in (xx+5,xx+59):
     for yy1 in (yy+5,yy+59):d.ellipse((xx1-1,yy1-1,xx1+1,yy1+1),fill='#637078')
d.rectangle((18,0,54,255),fill='#1d4f91');d.rectangle((58,0,63,255),fill='#293842')
for k in range(3):d.rectangle((148,139+k*6,181,141+k*6),fill='#35444c')
im.save(D/'plating.png')
rr=np.hypot((x-127.5)/127.5,(y-127.5)/127.5)
save('engine.png',255*np.exp(-rr**2*2.8))
