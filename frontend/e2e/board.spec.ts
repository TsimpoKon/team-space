import {test,expect} from '@playwright/test';
test('workspace collaboration and drag and drop',async({page,browser})=>{
 const suffix=Date.now();
 async function register(p:typeof page,email:string){await p.goto('/');await p.getByLabel('Email',{exact:true}).fill(email);await p.getByLabel('Password').fill('Browser-password-123');await p.getByRole('button',{name:'Create account'}).click();await expect(p.getByRole('button',{name:'Create workspace'})).toBeVisible();}
 const context=await browser.newContext();const other=await context.newPage();
 await register(page,'owner-'+suffix+'@example.com');await register(other,'member-'+suffix+'@example.com');
 await page.getByLabel('Workspace name').fill('Product launch');await page.getByRole('button',{name:'Create workspace'}).click();
 await expect(page.getByText('● Live')).toBeVisible();
 await page.getByLabel('Member email').fill('member-'+suffix+'@example.com');await page.getByRole('button',{name:'Add member'}).click();
 await expect(page.getByText('member-'+suffix+'@example.com · member')).toBeVisible();
 await other.getByRole('button',{name:'Sign out'}).click();await other.getByLabel('Password').fill('Browser-password-123');await other.getByRole('button',{name:'Sign in'}).click();await expect(other.getByText('● Live')).toBeVisible();
 await page.getByRole('button',{name:'+ New task'}).click();await page.getByLabel('Title').fill('Design landing page');await page.getByLabel('Description').fill('Prepare the first release');await page.getByRole('button',{name:'Save task'}).click();
 await expect(other.getByRole('heading',{name:'Design landing page'})).toBeVisible();
 await page.locator('.task').filter({hasText:'Design landing page'}).dragTo(page.locator('.column').filter({has:page.getByRole('heading',{name:/In progress/})}));
 await expect(other.getByLabel('Move Design landing page')).toHaveValue('progress');
 await page.screenshot({path:'test-results/dashboard.png',fullPage:true});await context.close();
});
