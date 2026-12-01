import {Router} from 'express';
import ProductController from '../controllers/ProductController.js'

const ProductRoutes = Router();

ProductRoutes.get('/', (req, res) => {
	if (req.query.name) {
		readProductByName(req, res);
	}
	else {
		readProduct(req, res);
	}
});

ProductRoutes.post('/', (req, res) => {
	createProduct(req, res);
});

ProductRoutes.put('/', (req, res) => {
	updateProduct(req, res);
});

ProductRoutes.delete('/', (req, res) => {
	deleteProduct(req, res);
});


