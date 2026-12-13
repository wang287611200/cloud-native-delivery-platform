import { history } from '@umijs/max';
import { Button, Result } from 'antd';
import React from 'react';

const NotFoundPage: React.FC = () => (
  <Result
    status="404"
    title="404"
    subTitle="访问的交付门户页面不存在或当前角色无权限查看。"
    extra={
      <Button type="primary" onClick={() => history.push('/delivery/apps')}>
        返回应用管理
      </Button>
    }
  />
);

export default NotFoundPage;
