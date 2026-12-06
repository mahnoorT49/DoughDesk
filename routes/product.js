import {Router} from 'express';
import ProductController from '../controllers/ProductController.js';
import reqAuth from '../config/auth_handler.js';

const ProductRoutes = Router();
ProductRoutes.use('/', reqAuth);

ProductRoutes.get('/', (req, res) => {
	if (req.query.name) {
		ProductController.readProductByName(req, res);
	}
	else {
		ProductController.readProduct(req, res);
	}
});

ProductRoutes.post('/', (req, res) => {
	ProductController.createProduct(req, res);
});

ProductRoutes.put('/', (req, res) => {
	ProductController.updateProduct(req, res);
});

ProductRoutes.delete('/', (req, res) => {
	ProductController.deleteProduct(req, res);
});


