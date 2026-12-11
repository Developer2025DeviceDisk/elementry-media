import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { CurrentUser, AuthenticatedUser } from '../../common/security/access';
import { sessionCookieName } from '../../common/security/panel-session';
import { Environment } from '../../config/environment';
import { AccountService } from './account.service';
import { ChangePasswordDto, VerifyPasswordDto } from './account.dto';

// Only the authenticated staff member's security settings are exposed here.
@Controller('admin/security')
export class AdminSecurityController {
  constructor(private readonly account: AccountService, private readonly config: ConfigService<Environment, true>) {}
  @Post('password') @HttpCode(204)
  async password(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.account.revokeSessions(user.id, dto.currentPassword, dto.newPassword);
    await this.end(req, res);
  }
  @Post('sessions/revoke') @HttpCode(204)
  async revoke(@CurrentUser() user: AuthenticatedUser, @Body() dto: VerifyPasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.account.revokeSessions(user.id, dto.currentPassword);
    await this.end(req, res);
  }
  private async end(req: Request, res: Response) {
    await new Promise<void>((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
    const production = this.config.get('NODE_ENV') === 'production';
    res.clearCookie(sessionCookieName(production, true), { path: '/', httpOnly: true, secure: production, sameSite: this.config.get('COOKIE_SAME_SITE', { infer: true }) });
  }
}
