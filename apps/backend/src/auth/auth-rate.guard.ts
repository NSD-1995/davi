import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
@Injectable()
export class AuthRateGuard implements CanActivate {
 private readonly attempts=new Map<string,{count:number;expires:number}>();
 canActivate(context:ExecutionContext){
  const req=context.switchToHttp().getRequest();const now=Date.now();const key=String(req.ip||req.socket?.remoteAddress||'unknown');
  for(const [ip,row] of this.attempts)if(row.expires<=now)this.attempts.delete(ip);
  const row=this.attempts.get(key)||{count:0,expires:now+60000};row.count++;this.attempts.set(key,row);
  if(row.count>20)throw new HttpException('Too many authentication attempts. Try again in one minute.',429);
  return true;
 }
}
