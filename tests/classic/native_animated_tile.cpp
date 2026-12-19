#include "vga_runtime.h"
#include <cassert>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <vector>
#include <cstring>
using namespace vga;
struct SurfacePixels { uint16_t px[6]; };
static bool sink(void* user,int32_t x,int32_t y,const uint16_t* p,uint16_t count){
  assert(x>=0&&y==0&&x+count<=6);memcpy(((SurfacePixels*)user)->px+x,p,count*2);return true;
}
int main(int argc,char**argv){
  assert(argc==2);std::ifstream file(argv[1],std::ios::binary);
  std::vector<uint8_t> bytes((std::istreambuf_iterator<char>(file)),{});
  VGAPack pack;assert(vga_pack_open(&pack,bytes.data(),bytes.size())&&vga_pack_verify(&pack));
  TileMap map(pack);assert(map.selectID(2));SurfacePixels fb{};Renderer renderer(pack,{6,1,sink,&fb});
  // Native renderer and JS exercise the same six times and verify each pixel against the JS-calculated output.
  for(uint64_t ms:{0ULL,50ULL,100ULL,150ULL,200ULL,1234567890123ULL}){
    memset(fb.px,0,sizeof(fb.px));assert(map.drawLayer(renderer,0,0,0,ms));
    for(auto p:fb.px)printf("%04x ",(unsigned)p);
  }
  puts("");return 0;
}
