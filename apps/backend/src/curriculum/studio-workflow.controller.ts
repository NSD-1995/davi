import { Body,Controller,Get,Param,Post,Req,UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StudioWorkflowService } from './studio-workflow.service';
@Controller('curriculum/studio') @UseGuards(JwtAuthGuard)
export class StudioWorkflowController {
 constructor(private readonly studio:StudioWorkflowService){}
 @Get('configuration') configuration(@Req() r:any){return this.studio.configuration(r.user);}
 @Get('versions/:id') status(@Req() r:any,@Param('id') id:string){return this.studio.status(r.user,id);}
 @Post('versions/:id/index') index(@Req() r:any,@Param('id') id:string){return this.studio.index(r.user,id);}
 @Post('versions/:id/generate') generate(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.studio.generate(r.user,id,body);}
 @Post('versions/:id/books') assemble(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.studio.assemble(r.user,id,body);}
 @Post('versions/:id/generate-book') generateBook(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.studio.generateBook(r.user,id,body);}
 @Post('versions/:id/publish') publish(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.studio.publish(r.user,id,body);}
 @Post('jobs/:id/retry') retry(@Req() r:any,@Param('id') id:string){return this.studio.jobAction(r.user,id,'retry');}
 @Post('jobs/:id/cancel') cancel(@Req() r:any,@Param('id') id:string){return this.studio.jobAction(r.user,id,'cancel');}
 @Post('resources/:id/reject') reject(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.studio.reject(r.user,id,body);}
}
