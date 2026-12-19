#include "vga_runtime.h"
#include <cassert>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <vector>
#include <cstring>
using namespace vga;
struct FB { uint16_t px[8]; };
static bool sink(void* user,int32_t x,int32_t y,const uint16_t* p,uint16_t count){
 assert(x>=0&&y==0&&x+count<=8);memcpy(((FB*)user)->px+x,p,count*2);return true;
}
int main(int argc,char**argv){
 assert(argc==2);std::ifstream file(argv[1],std::ios::binary);
 std::vector<uint8_t> bytes((std::istreambuf_iterator<char>(file)),{});
 VGAPack pack;assert(vga_pack_open(&pack,bytes.data(),bytes.size())&&vga_pack_verify(&pack));
 TileMap map(pack);assert(map.selectID(3));FB fb{};Renderer renderer(pack,{8,1,sink,&fb});
 for(uint64_t ms:{0ULL,100ULL,200ULL,300ULL,400ULL,1234567890123ULL}){
  memset(fb.px,0,sizeof(fb.px));assert(map.drawLayer(renderer,0,0,0,ms));
  for(auto p:fb.px)printf("%04x ",(unsigned)p);
 }
 puts("");return 0;
}
