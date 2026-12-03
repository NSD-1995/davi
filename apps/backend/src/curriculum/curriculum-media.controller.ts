import { Body,Controller,Get,Param,Post,Req,Res,UploadedFile,UseInterceptors,UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { bookPage } from './book-navigation';
import { BadRequestException } from '@nestjs/common';
import { CurriculumMediaService } from './curriculum-media.service';
@Controller('curriculum/media') @UseGuards(JwtAuthGuard)
export class CurriculumMediaController {
 constructor(private readonly service:CurriculumMediaService){}
 @Post('resources/:id/illustration') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:5*1024*1024,files:1}})) replace(@Req() r:any,@Param('id') id:string,@UploadedFile() file:any){return this.service.replaceIllustration(r.user,id,file);}
 @Get('health') health(@Req() r:any){return this.service.health(r.user);}
 @Post('jobs') enqueue(@Req() r:any,@Body() body:unknown){return this.service.enqueue(r.user,body);}
 @Get('jobs/adoptions/:id') history(@Req() r:any,@Param('id') id:string){return this.service.history(r.user,id);}
 @Post('jobs/:id/retry') retry(@Req() r:any,@Param('id') id:string){return this.service.retry(r.user,id);}
 @Post('jobs/:id/cancel') cancel(@Req() r:any,@Param('id') id:string){return this.service.cancel(r.user,id);}
 @Get('resources/:id') assets(@Req() r:any,@Param('id') id:string){return this.service.assets(r.user,id);}
 @Get(':id/pages/:page') async page(@Req() r:any,@Param('id') id:string,@Param('page') page:string,@Res() response:any){const asset=await this.service.download(r.user,id);if(asset.mimeType!=='application/pdf')throw new BadRequestException('Only PDF books have rendered pages.');const png=await bookPage(asset.data,Number(page));response.set({'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});response.send(png);}
 @Get(':id/content') async content(@Req() r:any,@Param('id') id:string,@Res() response:any){const asset=await this.service.download(r.user,id);response.set({'Content-Type':asset.mimeType,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"});response.send(asset.data);}
}
