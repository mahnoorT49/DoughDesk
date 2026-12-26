# DoughDesk
DoughDesk is a web-based Inventory and Product Costing Management System. It provides a platform for managing raw materials, products, inventory, production activity, and product costs.

## Using Doughesk

### On the web
You can access it on a browser through this link: [DoughDesk](https://dough-desk.vercel.app/)

A test account with sample data is available on the deployed application:  
Email: sweettoothi@gmail.com  
Password: sti12$

### Running it locally
You can also run it locally, although that will require a local MongoDB database.
1. Configure the backend .env file with `MONGODB_URI` and `JWT_SECRET`.
2. In the backend directory, run `npm install` followed by `npm start`.
3. In the client directory, configure the environment variables:
   - `VITE_API_URL=http://localhost:5000`  
   - `VITE_USE_MOCK=false`
5. Run `npm install` and `npm run dev` to start the frontend.
6. Optionally, run `npm run seed` to load sample data.
