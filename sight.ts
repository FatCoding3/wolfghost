import {Raycaster,Vector3,type Camera,type Intersection,type Mesh,type Object3D} from 'three'

type Avatar={
  root:Object3D
  head:Object3D
  parts:Mesh[]
  setObstructing:(blocked:boolean)=>void
}

// Aim at the selected avatar's head and chest. Test the visible meshes only,
// excluding the depth-only copies used when a player is translucent.
export function createSightCheck(){
  const ray=new Raycaster()
  const hits:Intersection[]=[]
  const center=new Vector3(),point=new Vector3(),right=new Vector3()
  const samples=[0,-.32,.32]
  function intersects(camera:Camera,avatar:Avatar){
    ray.ray.direction.subVectors(point,camera.position)
    ray.far=ray.ray.direction.length()
    ray.ray.direction.normalize()
    hits.length=0
    for(const part of avatar.parts)if(part.visible)ray.intersectObject(part,false,hits)
    return hits.length>0
  }
  return (camera:Camera,players:Avatar[],target:number)=>{
    const selected=players[target]
    let inView=false
    if(selected){
      selected.head.getWorldPosition(center)
      point.copy(center).project(camera)
      inView=Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1
      right.setFromMatrixColumn(camera.matrixWorld,0)
      ray.ray.origin.copy(camera.position)
    }
    for(const avatar of players){
      let blocked=false
      if(inView&&avatar!==selected&&avatar.root.visible){
        avatar.root.updateWorldMatrix(true,true)
        for(const offset of samples){
          point.copy(center).addScaledVector(right,offset)
          if(intersects(camera,avatar)){blocked=true;break}
        }
        if(!blocked){
          point.copy(center)
          point.y-=.72
          blocked=intersects(camera,avatar)
        }
      }
      avatar.setObstructing(blocked)
    }
  }
}
