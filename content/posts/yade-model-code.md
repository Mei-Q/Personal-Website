---
title: "本科毕业设计附录代码：YADE 走滑断层模型"
description: "用于走滑断层离散元模拟的 Python 代码，包含分层材料赋值、断层位置设置、边界约束与加载速度控制。"
date: "2026-05-31"
tags: ["本科毕业设计", "走滑断层", "离散元", "YADE", "Python"]
categories: ["研究笔记"]
language: "zh"
draft: false
cover: "/images/paper-reading.svg"
series: "本科毕业设计 · 走滑断层离散元模拟"
order: 2
---

## 模型材料、边界条件与加载速度

```python
import os,io
import shutil
import numpy as np
import math
from yade import pack, export, ymport, utils , plot
from yade import *
from yade.wrapper import *
from minieigen import *

# c++ implementations for performance reasons
from yade._utils import *

def main(O,spheres,ColorMap,maxh,baseWallThickness, box_depth):
    from yade import pack, export, ymport, utils , plot
    # 这里 layer1mat - layer3mat 和 prebroken 都是定义材料，可以根据实验要求修改具体参数（杨氏模量、泊松比、密度、法向粘聚力、剪切粘聚力）
    layer1mat = O.materials.append(CohFrictMat(young=1e9,
                                               poisson=0.333,
                                               frictionAngle=0.0,
                                               density=4800.0,
                                               normalCohesion=0.0,
                                               shearCohesion=0.0,
                                               momentRotationLaw=False,
                                               label='salt'))

    layer2mat = O.materials.append(CohFrictMat(young=1e9,
                                               poisson=0.333,
                                               frictionAngle=0.1,
                                               density=4800.0,
                                               normalCohesion=2.25e6,
                                               shearCohesion=2.5e6,
                                               momentRotationLaw=True,
                                               label='layer2'))

    layer3mat = O.materials.append(CohFrictMat(young=1e9,
                                               poisson=0.333,
                                               frictionAngle=0.1,
                                               density=4800.0,
                                               normalCohesion=2.6e6,
                                               shearCohesion=2.65e6,
                                               momentRotationLaw=True,
                                               label='layer3'))

    prebroken = O.materials.append(CohFrictMat(young=1e9,
                                               poisson=0.333,
                                               frictionAngle=0.03,
                                               density=4800.0,
                                               normalCohesion=2.0e6,
                                               shearCohesion=2.0e6,
                                               momentRotationLaw=True,
                                               label='prebroken_layer'))

    # 这里开始才是定义非能干层和先存弱带/断裂。
    # 如果需要启用不同地层，可以取消下面对应代码块的注释。
    # 这是第一种强度的，最弱。
    layer1color='red'
    layer1minhratio=0.5/6.0
    layer1maxhratio=0.8/6.0
    layer1min=layer1minhratio*maxh
    layer1max=layer1maxhratio*maxh
    minx = 0.0
    maxx = box_depth
    setmat(O,spheres,ColorMap,layer1mat,layer1color,layer1min,layer1max,minx,maxx)

    这里是中等强度的。
    layer2color='blue'
    layer2minhratio=3.8/6.0
    layer2maxhratio=4.5/6.0
    layer2min=layer2minhratio*maxh
    layer2max=layer2maxhratio*maxh
    setmat(O,spheres,ColorMap,layer2mat,layer2color,layer2min,layer2max,minx,maxx)

    这里是高强度的。
    layer3color='green'
    layer3minhratio=4.5/6.0
    layer3maxhratio=6.0/6.0
    layer3min=layer3minhratio*maxh
    layer3max=layer3maxhratio*maxh
    setmat(O,spheres,ColorMap,layer3mat,layer3color,layer3min,layer3max,minx,maxx)

    # 这里是先存弱带/断裂的设置。
    # use_prebroken_fault 控制是否设置先存断裂：
    # True  = 设置先存断裂
    # False = 不设置先存断裂
    # 后续使用，只需要修改 True/False，和先存断裂宽度 prebroken_width 的数值。
    use_prebroken_fault = True

    # 先存断裂宽度，单位与模型坐标一致。
    # 原脚本判断条件为 box_depth*0.5-1.0 < x < box_depth*0.5+1.0，
    prebroken_width = 2.0

    # 先存断裂中心位置，保持与原脚本一致，位于模型 x 方向中部。
    prebroken_center_x = box_depth*0.5

    prebrokencolor='red'

    if use_prebroken_fault:
        setline(O,
                spheres,
                ColorMap,
                prebroken,
                prebrokencolor,
                baseWallThickness,
                box_depth,
                prebroken_width,
                prebroken_center_x)

# 设置地层，也就是能干层、非能干层的函数。
def setmat(O,spheres,ColorMap,matLayer,color,minh,maxh,minx,maxx):

    print('set mat')
    print ("maxh:",maxh)
    for ball in spheres:
        x=O.bodies[ball].state.pos[0]
        y=O.bodies[ball].state.pos[1]
        z=O.bodies[ball].state.pos[2]
        if ((minh) <= z < (maxh)):
            if ((minx) <= x < (maxx)):
                O.bodies[ball].shape.color = ColorMap[color][0]
                O.bodies[ball].material = O.materials[matLayer]
                continue

# 设置先存弱带/断裂的函数。
def setline(O,spheres,ColorMap,matLayer,color,baseWallThickness,box_depth,faultWidth,faultCenterX=None):
    # faultWidth 为先存断裂总宽度，必须由 main() 中的 prebroken_width 传入。
    # 这样不会在函数内部再次固定宽度，便于做宽度单因素实验。
    if faultCenterX is None:
        faultCenterX = box_depth*0.5
    # faultWidth <= 0.0 时，不设置先存断裂。
    # 这相当于原来把 setline 调用注释掉，只是不再需要手动注释代码。
    if faultWidth <= 0.0:
        print('No prebroken fault is set because faultWidth <= 0.0')
        return

    halfFaultWidth = 0.5*faultWidth
    faultMinX = faultCenterX - halfFaultWidth
    faultMaxX = faultCenterX + halfFaultWidth
    faultMinZ = 0.0
    faultMaxZ = 0.0 + baseWallThickness

    print('set prebroken fault')
    print('prebroken fault width:', faultWidth)
    print('prebroken fault x range:', faultMinX, faultMaxX)
    print('prebroken fault z range:', faultMinZ, faultMaxZ)

    for ball in spheres:
        x=O.bodies[ball].state.pos[0]
        y=O.bodies[ball].state.pos[1]
        z=O.bodies[ball].state.pos[2]

        if faultMinZ <= z < faultMaxZ:
            # if (((y-x-box_depth*0.5+math.sqrt(2)) > 0) & ((y-x-box_depth*0.5-math.sqrt(2)) < 0)):
            #     O.bodies[ball].shape.color = ColorMap[color][0]
            #     O.bodies[ball].material = O.materials[matLayer]
            #     continue

            if faultMinX < x < faultMaxX:
                O.bodies[ball].shape.color = ColorMap[color][0]
                O.bodies[ball].material = O.materials[matLayer]
                continue
def setBoundary(O, spheres, ColorMap, mgGroup, blackGroup, box_length, box_depth, wallThickness, baseWallThickness):
    print('set boundary')
    for ball in spheres:
        x=O.bodies[ball].state.pos[0]
        y=O.bodies[ball].state.pos[1]
        z=O.bodies[ball].state.pos[2]
        if (box_length-wallThickness) <= y < box_length:
            if (0.0) <= x < (box_depth/2.0):
                O.bodies[ball].shape.color = ColorMap['black'][0]
                blackGroup.append(ball)
                continue
            elif (box_depth/2.0) <= x <= box_depth:
                O.bodies[ball].shape.color = ColorMap['medium gray'][0]
                mgGroup.append(ball)
                continue
        elif (0.0) <= y < (0.0+wallThickness):
            if (0.0) <= x < (box_depth/2.0):
                O.bodies[ball].shape.color = ColorMap['black'][0]
                blackGroup.append(ball)
                continue
            elif (box_depth/2.0) <= x <= box_depth:
                O.bodies[ball].shape.color = ColorMap['medium gray'][0]
                mgGroup.append(ball)
                continue
        elif (0.0) <= z < (0.0+baseWallThickness):
            if (0.0) <= x < (box_depth/2.0):
                O.bodies[ball].shape.color = ColorMap['black'][0]
                blackGroup.append(ball)
                continue
            elif (box_depth/2.0) <= x <= box_depth:
                O.bodies[ball].shape.color = ColorMap['medium gray'][0]
                mgGroup.append(ball)
                continue

    # 去除重复 id。
    blackGroup = list(set(blackGroup))
    mgGroup = list(set(mgGroup))
    return mgGroup, blackGroup

def setPushing(O, yBoxBefore1, yBoxBefore2, yBoxBehind1, yBoxBehind2, pushvel, mgGroup, blackGroup):
    print('set pushing')
    # 简单剪切。
    yBoxBefore1.state.vel = Vector3(pushvel[0], pushvel[1],pushvel[2])
    yBoxBehind1.state.vel = Vector3(pushvel[0], pushvel[1],pushvel[2])
    yBoxBefore2.state.vel = Vector3(-pushvel[0], -pushvel[1],-pushvel[2])
    yBoxBehind2.state.vel = Vector3(-pushvel[0], -pushvel[1],-pushvel[2])

    for ball in mgGroup:
        O.bodies[ball].state.blockedDOFs='xyzXY'
        O.bodies[ball].state.vel = Vector3(-pushvel[0],  -pushvel[1], -pushvel[2])

    for ball in blackGroup:
        O.bodies[ball].state.blockedDOFs='xyzXY'
        O.bodies[ball].state.vel = Vector3(pushvel[0], pushvel[1], pushvel[2])

    print("mgGroup")

def hello():
    print("HELLO",flush=True)
```
