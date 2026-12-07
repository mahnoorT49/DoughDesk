import {Router} from 'express';
import ProductController from '../controllers/ProductController.js';
import reqAuth from '../config/auth_handler.js';

const ProductRoutes = Router();
ProductRoutes.use('/', reqAuth);

ProductRoutes.get('/', (req, res) => {
	ProductController.readProducts(req, res);
});

ProductRoutes.get('/:id', (req, res) => {
	ProductController.readProduct(req, res);
});

ProductRoutes.post('/', (req, res) => {
	ProductController.createProduct(req, res);
});

ProductRoutes.put('/:id', (req, res) => {
	ProductController.updateProduct(req, res);
});

ProductRoutes.delete('/:id', (req, res) => {
	ProductController.deleteProduct(req, res);
});

export default ProductRoutes;
